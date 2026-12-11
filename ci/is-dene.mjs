// Çalışan bir Kovan'da bir işi baştan sona sürer (deneme modu: model çağrılmaz) ve sonucu denetler.
// Windows denemesi bunu Baslat.cmd ile açılan Kovan'a karşı koşturur (ci/windows-baslat-test.ps1); her işletim sisteminde çalışır.
//   node ci/is-dene.mjs <adres> <proje klasörü>      ör. node ci/is-dene.mjs http://127.0.0.1:8797 ornekler/proje-ornek
// Sırayla: proje haritasını çıkarır, örnek hatayı yalın akışta iş olarak açar, iş kartını ve teslimi önerilen seçenekle
// onaylar (sınavdaki vekil kıdemli gibi), sonra bakar: iş bitti mi, testler gerçekten koştu mu (önce kırmızı, sonra yeşil),
// yama çıktı mı, yama temiz bir kopyaya uygulanınca testler geçiyor mu, verilen klasöre dokunulmadı mı.
// Canlı bir Kovan'a karşı koşturma: iş açar. Yalnızca deneme için açılmış bir Kovan'da kullan.
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const [adresHam, projeHam] = process.argv.slice(2);
if (!adresHam || !projeHam) {
  console.error("Kullanım: node ci/is-dene.mjs <adres> <proje klasörü>");
  process.exit(2);
}
const adres = adresHam.replace(/\/+$/, "");
const proje = path.resolve(projeHam);
const ISTEK = "Taksit planında tutar taksit sayısına tam bölünmeyince kalan kuruş kayboluyor: 100,00 TL 3 taksitte 33,33 + 33,33 + 33,33 = 99,99 TL ediyor. "
  + "Taksitlerin toplamı tutara eşit olmalı; kalan kuruş son taksite eklensin. Tam bölünen tutarlarda sonuç değişmesin.";

let kalan = 0;
const tekSatir = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
function denet(ad, tamam, ayrinti = "") {
  const ek = tekSatir(ayrinti).slice(0, 600);
  if (!tamam) {
    kalan++;
    if (process.env.GITHUB_ACTIONS) console.log(`::error title=Is denemesi::KALDI: ${ad} ${ek}`);
  }
  console.log(`[${tamam ? "OK" : "XX"}] ${ad}${ek ? " " + ek : ""}`);
}

async function api(yol, govde) {
  const yanit = await fetch(adres + yol, govde === undefined ? {} : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(govde) });
  const metin = await yanit.text();
  let veri;
  try { veri = JSON.parse(metin); } catch { veri = { detail: metin.slice(0, 300) }; }
  if (!yanit.ok) throw new Error(`${yol} → ${yanit.status}: ${veri.detail ?? metin.slice(0, 300)}`);
  return veri;
}
const uyu = (ms) => new Promise((coz) => setTimeout(coz, ms));

/** Klasörün içeriğinin özeti: verilen klasöre dokunulmadığını görmek için (yollar ve baytlar). */
function klasorOzeti(kok) {
  const h = crypto.createHash("sha256");
  const gez = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (e.name === "node_modules" || e.name === ".git") continue;
      const y = path.join(d, e.name);
      if (e.isDirectory()) gez(y);
      else h.update(path.relative(kok, y).split(path.sep).join("/") + "\0").update(fs.readFileSync(y)).update("\0");
    }
  };
  gez(kok);
  return h.digest("hex");
}

const temiz = (etiket) => etiket.replace(/\s*\(Önerilen\)\s*$/i, "").trim();
/** Bir soruya cevap: test komutunda projenin kendi komutu (npm test) varsa o; gerisinde önerilen, yoksa ilk seçenek. */
function soruCevabi(s) {
  const etiketler = s.secenekler.map((o) => o.etiket);
  if (/test komutu/i.test(s.baslik)) {
    const npm = etiketler.find((e) => temiz(e) === "npm test");
    if (npm) return { secilenler: [temiz(npm)] };
  }
  const onerilen = etiketler.filter((e) => /\(Önerilen\)\s*$/i.test(e));
  const secim = onerilen.length ? (s.coklu ? onerilen : [onerilen[0]]) : etiketler.slice(0, 1);
  return secim.length ? { secilenler: secim.map(temiz) } : { secilenler: [], serbest: "Önerdiğin şekilde ilerle." };
}
/** Karar ekranındaki seçim: önerilen, yoksa kabul. Takılma duraklarında null (kurtarmaz). */
function kararSecimi(b) {
  if (b.sebep !== "insan") return null;
  return (b.secenekler.find((x) => x.onerilen && !x.tehlikeli) ?? b.secenekler.find((x) => x.anahtar === "kabul") ?? null)?.anahtar ?? null;
}

async function haritaCikar() {
  // Betik aynı Kovan'da ikinci kez koşarsa harita günceldir; o zaman başlatmak hata verir
  const ilk = await api("/api/harita/durum", { klasor: proje, mod: "deneme" });
  if (ilk.bekleyen === 0 && ilk.genel_var && !["calisiyor", "durduruluyor"].includes(ilk.kosu?.durum)) return { ...ilk, guncel: true };
  await api("/api/harita/baslat", { klasor: proje, mod: "deneme" });
  const son = Date.now() + 120_000;
  for (;;) {
    const d = await api("/api/harita/durum", { klasor: proje, mod: "deneme" });
    if (!d.kosu || !["calisiyor", "durduruluyor"].includes(d.kosu.durum)) return { ...d, guncel: false };
    if (Date.now() > son) throw new Error("Harita 120 sn içinde bitmedi");
    await uyu(400);
  }
}

/** İşi bitene ya da takılana kadar sürer; durakları ve son ayrıntıyı döndürür. */
async function isiSur(id) {
  const duraklar = [];
  const gorulen = new Set();
  const son = Date.now() + 300_000;
  let takilma = null;
  for (;;) {
    const d = await api(`/api/fikirler/${id}`);
    const durum = d.fikir.durum;
    if (durum === "tamamlandi" || durum === "durduruldu") return { d, duraklar, takilma };
    if (Date.now() > son) return { d, duraklar, takilma: `300 sn içinde bitmedi (durum: ${durum})` };
    const b = d.bekleme;
    if (durum !== "bekliyor" || !b) { await uyu(300); continue; }
    const anahtar = `${b.adim_id}:${b.zaman}`;
    if (gorulen.has(anahtar)) { await uyu(300); continue; }
    gorulen.add(anahtar);
    if (b.sebep === "ajan_sorusu" && b.sorular?.length) {
      const cevaplar = b.sorular.map(soruCevabi);
      duraklar.push(`${b.asama_ad ?? "-"}: ${b.sorular.map((s, i) => `${s.baslik} → ${cevaplar[i].secilenler.join(", ") || cevaplar[i].serbest}`).join("; ")}`);
      await api(`/api/fikirler/${id}/cevap`, { cevaplar });
      continue;
    }
    const secim = kararSecimi(b);
    if (!secim) {
      takilma = `${b.sebep}${b.baslik ? ` (${b.baslik})` : ""}: ${tekSatir(b.mesaj).slice(0, 400)}`;
      return { d, duraklar, takilma };
    }
    duraklar.push(`${b.asama_ad ?? "-"}: ${secim}`);
    await api(`/api/fikirler/${id}/karar`, { secim, not: "" });
  }
}

/** Test adımının özetindeki sayılar ("ℹ tests 6 · ℹ pass 4 · ℹ fail 2"); yoksa null. */
function testSayilari(adim) {
  const al = (ad) => { const m = new RegExp(`\\b${ad} (\\d+)`).exec(adim?.ozet ?? ""); return m ? Number(m[1]) : null; };
  const s = { tests: al("tests"), pass: al("pass"), fail: al("fail") };
  return s.tests === null || s.fail === null ? null : s;
}

/** Yamayı temiz bir kopyaya uygular ve projenin testlerini koşar: kullanıcının yapacağı şey. */
function yamayiDene(yama, dosyalar) {
  const kok = fs.mkdtempSync(path.join(os.tmpdir(), "kovan-is-dene-"));
  const once = path.join(kok, "once");
  const sonra = path.join(kok, "sonra");
  fs.cpSync(proje, once, { recursive: true });
  fs.cpSync(proje, sonra, { recursive: true });
  const yamaYolu = path.join(kok, "degisiklik.patch");
  fs.writeFileSync(yamaYolu, yama);
  const test = (cwd) => spawnSync(process.execPath, ["--test"], { cwd, encoding: "utf8", timeout: 120_000 });
  const sonSatirlar = (r) => `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split("\n").slice(-6).join(" | ");
  const git = spawnSync("git", ["--version"], { encoding: "utf8" });
  if (git.status !== 0) { console.log("[--] git yok; yamayı uygulama denetimi atlandı"); return; }
  const uygula = spawnSync("git", ["apply", "--verbose", yamaYolu], { cwd: sonra, encoding: "utf8" });
  denet("Yama temiz kopyaya uygulanıyor (git apply)", uygula.status === 0, `${uygula.stderr}`.trim().split("\n").slice(-3).join(" | "));
  if (uygula.status !== 0) return;
  const yeni = test(sonra);
  denet("Yamalı projede testler yeşil", yeni.status === 0, yeni.status === 0 ? "" : sonSatirlar(yeni));
  // Kabul testi hatayı gerçekten yakalıyor mu: yamanın eklediği test dosyaları eski koda konunca kırmızı olmalı
  const eklenen = dosyalar.filter((x) => x.durum === "eklendi" && /(^|\/)test\//.test(x.yol));
  for (const x of eklenen) {
    fs.mkdirSync(path.dirname(path.join(once, x.yol)), { recursive: true });
    fs.copyFileSync(path.join(sonra, x.yol), path.join(once, x.yol));
  }
  const eski = test(once);
  denet("Yeni kabul testi eski kodda kırmızı (hatayı yakalıyor)", eklenen.length > 0 && eski.status !== 0, `${eklenen.length} test dosyası; çıkış kodu ${eski.status}`);
}

try {
  const durum = await api("/api/durum");
  denet("Kovan ayakta, deneme motoru hazır", durum.motorlar?.deneme?.hazir === true, `sürüm ${durum.surum}`);
  denet("Proje klasörü yerinde", fs.existsSync(path.join(proje, "package.json")), proje);
  const onceki = klasorOzeti(proje);

  const h = await haritaCikar();
  denet("Proje haritası çıktı", (h.guncel || h.kosu?.durum === "bitti") && h.dosya_sayisi > 0 && h.notlu === h.dosya_sayisi && h.genel_var,
    `${h.notlu}/${h.dosya_sayisi} dosya; ${h.guncel ? "harita zaten günceldi" : `${h.kosu?.durum ?? "koşu yok"}; ${h.kosu?.mesaj ?? ""}`}`);

  const { id } = await api("/api/fikirler", { baslik: "Taksit planında kalan kuruş", metin: ISTEK, profil: "is", motor: "deneme", proje });
  console.log(`     iş açıldı: ${id}`);
  const { d, duraklar, takilma } = await isiSur(id);
  for (const [i, x] of duraklar.entries()) console.log(`     durak ${i + 1}: ${x}`);
  denet("İş baştan sona bitti", d.fikir.durum === "tamamlandi" && !takilma, takilma ?? `durum: ${d.fikir.durum}; ${duraklar.length} durak`);
  console.log("     adımlar: " + d.adimlar.map((a) => `${a.asama_id}/${a.tip}/${a.ajan}:${a.durum}`).join(" → "));

  // Testler gerçekten koştu mu (hakem, bash ile koşan test komutudur): sayılar adımların özetinde durur.
  // Baz çizgisinde mevcut testler yeşil, kabul testi yazılınca kırmızı, kod yazılınca daha çok testle yeşil.
  const kontrol = (asama) => testSayilari(d.adimlar.filter((a) => a.tip === "kontrol" && a.asama_id === asama).at(-1));
  const [baz, kirmizi, yesil] = [kontrol("baz-cizgisi"), kontrol("kiran-test"), kontrol("duzeltme")];
  const yaz = (s) => (s ? `${s.tests} test, ${s.fail} kırmızı` : "sayı yok");
  denet("Baz çizgisi: mevcut testler koştu ve yeşil", Boolean(baz && baz.tests > 0 && baz.fail === 0), yaz(baz));
  denet("Kabul testi önce kırmızı görüldü", Boolean(kirmizi && baz && kirmizi.fail > 0 && kirmizi.tests > baz.tests), yaz(kirmizi));
  denet("Kod yazılınca bütün testler yeşil", Boolean(yesil && kirmizi && yesil.fail === 0 && yesil.tests === kirmizi.tests), yaz(yesil));
  denet("İşin istemine proje haritası girdi", (d.harita?.dosya ?? 0) > 0, `${d.harita?.dosya ?? 0} dosya notu`);

  denet("Yama çıktı", Boolean(d.yama?.dosyalar?.length), (d.yama?.dosyalar ?? []).map((x) => `${x.yol} (${x.durum})`).join(", "));
  if (d.yama) {
    const fark = await api(`/api/fikirler/${id}/fark`);
    denet("Değişiklikler satır satır okunuyor", fark.dosyalar.length > 0 && fark.eklenen > 0, `+${fark.eklenen} -${fark.silinen}, ${fark.dosyalar.length} dosya`);
    const satirSonu = fark.dosyalar.flatMap((x) => x.parcalar.flatMap((p) => p.satirlar)).filter((s) => s.metin.endsWith("\r")).length;
    denet("Değişiklik satırlarında satır sonu artığı yok", satirSonu === 0, satirSonu ? `${satirSonu} satır \\r ile bitiyor` : "");
    const yama = await api(`/api/fikirler/${id}/dosya?yol=${encodeURIComponent(d.yama.dosya)}`);
    denet("Yama dosyası okunuyor", !yama.kesildi && yama.icerik.includes("+++ b/"), `${yama.boyut} bayt`);
    yamayiDene(yama.icerik, d.yama.dosyalar);
  }

  denet("Verilen klasöre dokunulmadı", klasorOzeti(proje) === onceki);
} catch (e) {
  denet("Beklenmeyen hata", false, e?.stack ?? String(e));
}

console.log("");
if (kalan > 0) { console.log(`${kalan} denetim KALDI.`); process.exit(1); }
console.log("İş denemesi geçti.");
