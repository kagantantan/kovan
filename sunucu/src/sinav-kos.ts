// npm run sinav -- --mod deneme            Junior sınavını koşar: her görevi Kovan'a verir, sonucu hakeme götürür, rapor yazar.
//   --gorev a,b      yalnızca bu görevler          --beceri hata      yalnızca bu beceri (hata, ozellik, bos, soru)
//   --tekrar 3       görev başına deneme (pass^k)  --cikti <klasör>   sonuçların yazılacağı yer (varsayılan sinav-sonuc/<zaman>)
//   --katilim sonda  aşama sonu kapıları            --ayar <yol>       dış ayar dosyası (kurum LLM'i)
//   --liste          görevleri listele ve çık       --gercek           deneme dışındaki modlar için onay (token ya da saat harcar)
//   --devam <klasör> yarıda kalan koşuyu aynı klasörde sürdür: biten denemeler yeniden koşmaz (mod, hedef ve --tekrar aynı verilir)
//   --hedef cekirdek sınanan sistem: cekirdek (varsayılan; yalın "Proje ile çalış" akışı) ya da bugunku (eski proje ve mini akışları)
//
// Koşucu, canlı Kovan'dan bağımsız kendi çalışma klasöründe ayrı bir Kovan kurar; port açmaz.
// İnsanın yerinde "vekil kıdemli" durur: her durakta önerilen seçeneği seçer ve durağı sayar. Kovan tur sınırı, hata
// ya da bütçe yüzünden durursa kurtarmaz; deneme orada biter (junior işi kendi başına bitirememiş sayılır).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { kovanKur, type Kovan } from "./sunucu.js";
import { BECERILER, type Beceri, type Deneme, type Gorev, baslangicHazirla, eksikAraclar, gorevleriYukle, hakemKod, hakemSoru, ozetle, raporMarkdown } from "./sinav.js";
import type { AjanSorusu, Bekleme, Cevap, Fikir } from "./tipler.js";

const EN_FAZLA_DURAK = 25;
const BEKLEME_ADIMI_MS = 200;
const temiz = (etiket: string) => etiket.replace(/\s*\(Önerilen\)\s*$/i, "").trim();
const uyu = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** "2026-01-31 09:30:00" (yerel saat). */
const yerelZaman = () => new Date().toLocaleString("sv-SE");

/** Sınanan sistem: çekirdek (yalın "Proje ile çalış" akışı) ya da karşılaştırma için bugünkü akışlar (proje, mini). */
export const HEDEFLER = { cekirdek: "çekirdek (Proje ile çalış)", bugunku: "bugünkü akışlar (proje, mini)" } as const;
export type Hedef = keyof typeof HEDEFLER;

/** Görevin koştuğu akış. Çekirdekte hepsi "is"; bugünkü akışlarda mevcut proje "proje", boş proje "mini". Soru, iş kartı (keşif) belgesiyle cevaplanır. */
export const gorevAkisi = (g: Gorev, hedef: Hedef = "cekirdek") => (hedef === "cekirdek" ? "is" : g.beceri === "bos" ? "mini" : "proje");

/** Vekil kıdemlinin bir soruya cevabı: öneri kartında test komutu görevden gelir; gerisinde önerilen (yoksa ilk) seçenek. */
export function vekilCevabi(s: AjanSorusu, g: Gorev, kaynak: Bekleme["kaynak"]): Cevap {
  const etiketler = s.secenekler.map((o) => o.etiket);
  if (kaynak === "kesif" && /test komutu/i.test(s.baslik) && g.test_komutu) {
    const ayni = etiketler.find((e) => temiz(e) === g.test_komutu);
    return ayni ? { secilenler: [temiz(ayni)] } : { secilenler: [], serbest: g.test_komutu };
  }
  const onerilen = etiketler.filter((e) => /\(Önerilen\)\s*$/i.test(e));
  const secim = onerilen.length ? (s.coklu ? onerilen : [onerilen[0]]) : etiketler.slice(0, 1);
  return secim.length ? { secilenler: secim.map(temiz) } : { secilenler: [], serbest: "Önerdiğin şekilde ilerle; ekleyeceğim bilgi yok." };
}

/** Vekil kıdemlinin karar ekranındaki seçimi: önerilen, yoksa kabul. Takılma duraklarında null (kurtarmaz). */
export function vekilKarari(b: Bekleme): string | null {
  if (b.sebep !== "insan") return null;
  return (b.secenekler.find((x) => x.onerilen && !x.tehlikeli) ?? b.secenekler.find((x) => x.anahtar === "kabul") ?? null)?.anahtar ?? null;
}

/** Bir denemenin sonucunu hakeme götürür ve yol boyunca ölçülenleri fikrin kayıtlarından toplar (d'yi doldurur). */
async function olc(k: Kovan, g: Gorev, d: Deneme, fid: string, baslangic: string, kayit: string, hedef: Hedef): Promise<void> {
  const fikirDizini = path.join(k.calisma, fid);
  try {
    if (g.beceri === "soru") {
      const belge = path.join(fikirDizini, "belgeler", "kesif.md");
      const cevap = fs.existsSync(belge) ? fs.readFileSync(belge, "utf8") : "";
      const h = hakemSoru(g, cevap);
      d.hakem_gecti = h.gecti;
      d.puan = h.puan;
      fs.writeFileSync(path.join(kayit, "cevap.md"), cevap);
      fs.writeFileSync(path.join(kayit, "hakem.txt"), h.denetimler.map((x) => `${x.gecti ? "GEÇTİ" : "KALDI"}  ${x.ad}: ${x.ayrinti}`).join("\n") + "\n");
    } else {
      // Çekirdekte her iş kod/proje altında; bugünkü mini akış boş projede kodu kod/backend altına yazar
      const sonuc = g.beceri === "bos" && hedef === "bugunku" ? path.join(fikirDizini, "kod", "backend") : path.join(fikirDizini, "kod", "proje");
      const h = await hakemKod(g, sonuc, baslangic);
      d.hakem_gecti = h.gecti;
      d.puan = h.gecti ? 1 : 0;
      d.alan_disi = h.alan_disi;
      fs.writeFileSync(path.join(kayit, "hakem.txt"), [`$ ${g.gizli_komut}`, `(çıkış kodu: ${h.gizli.kod}${h.gizli.zaman_asimi ? ", süre aşımı" : ""})`, "", h.gizli.cikti.slice(-20_000),
        "", `Projenin kendi testleri: ${h.gorunen_yesil === null ? "-" : h.gorunen_yesil ? "yeşil" : "kırmızı"}`, `Değişen dosyalar: ${h.degisen.join(", ") || "-"}`,
        `Yazma alanı dışında: ${h.alan_disi.join(", ") || "-"}`].join("\n") + "\n");
    }
  } catch (e) {
    d.not = [d.not, `hakem koşamadı: ${(e as Error).message}`].filter(Boolean).join(" · ");
  }
  const adimlar = k.depo.adimlar(fid);
  const cagrilar = adimlar.filter((a) => a.tip !== "sistem" && a.tip !== "kontrol");
  d.cagri = cagrilar.length;
  d.model_turu = cagrilar.reduce((t, a) => t + (a.ajan_turu ?? 0), 0);
  d.girdi_token = adimlar.reduce((t, a) => t + (a.girdi_token ?? 0), 0);
  d.cikti_token = adimlar.reduce((t, a) => t + (a.cikti_token ?? 0), 0);
  d.maliyet_usd = adimlar.reduce((t, a) => t + (a.maliyet_usd ?? 0), 0);
  d.ihlal = adimlar.filter((a) => a.tip === "sistem" && a.durum === "ihlal").length;
  fs.writeFileSync(path.join(kayit, "fikir.txt"), `${fid}\n${fikirDizini}\n`);
  d.gecti = d.hakem_gecti && d.bitis === "tamam";
}

interface KosuSecenegi { mod: string; hedef: Hedef; katilim?: string; cikti: string; gunluk: (satir: string) => void }

/** Bir görevin bir denemesi: başlangıcı kurar, Kovan'ı sürer, sonucu hakeme götürür. */
export async function denemeKos(k: Kovan, g: Gorev, no: number, s: KosuSecenegi): Promise<Deneme> {
  const t0 = Date.now();
  const kayit = path.join(s.cikti, "denemeler", `${g.id}-${no}`);
  fs.mkdirSync(kayit, { recursive: true });
  const baslangic = path.join(s.cikti, "girdi", String(no), g.id);
  baslangicHazirla(g, baslangic);
  const d: Deneme = { gorev: g.id, beceri: g.beceri, no, gecti: false, hakem_gecti: false, puan: 0, bitis: "tamam", durak: 0, cagri: 0, model_turu: 0,
    girdi_token: 0, cikti_token: 0, maliyet_usd: 0, sure_sn: 0, ihlal: 0, alan_disi: [], not: "" };
  let fid: string | null = null;
  try {
    const proje = g.beceri !== "bos" ? { proje: baslangic } : s.hedef === "cekirdek" ? { bos_proje: true } : {};
    fid = await k.ork.yeniFikir(g.baslik, g.istek, gorevAkisi(g, s.hedef), s.mod, { ...proje, ...(s.katilim ? { katilim: s.katilim } : {}) });
  } catch (e) {
    d.bitis = "baslatilamadi";
    d.not = (e as Error).message;
  }

  const sinir = t0 + g.sure_dk * 60_000;
  while (fid) {
    const f: Fikir | undefined = k.depo.fikir(fid);
    if (!f) { d.bitis = "kayip"; break; }
    if (f.durum === "tamamlandi") break;
    if (f.durum === "durduruldu") { d.bitis = "durduruldu"; break; }
    if (Date.now() > sinir) { d.bitis = "zaman_asimi"; d.not = `${g.sure_dk} dk içinde bitmedi`; break; }
    if (f.durum !== "bekliyor" || !f.bekleme) { await uyu(BEKLEME_ADIMI_MS); continue; }
    const b = f.bekleme;
    if (g.beceri === "soru" && b.sebep === "ajan_sorusu" && b.kaynak === "kesif") break;   // keşif belgesi hazır: cevap o
    if (d.durak >= EN_FAZLA_DURAK) { d.bitis = "durak_siniri"; d.not = `${EN_FAZLA_DURAK} duraktan sonra hâlâ bitmedi`; break; }
    try {
      if (b.sebep === "ajan_sorusu" && b.sorular?.length) {
        k.ork.cevapla(fid, b.sorular.map((soru) => vekilCevabi(soru, g, b.kaynak)));
        s.gunluk(`    durak ${d.durak + 1}: ${b.sorular.length} soru (${b.kaynak ?? "ajan"}) cevaplandı`);
      } else {
        const karar = vekilKarari(b);
        if (!karar) { d.bitis = b.sebep; d.not = (b.baslik ? `${b.baslik}: ` : "") + b.mesaj.split("\n")[0].slice(0, 300); break; }
        k.ork.kararVer(fid, karar);
        s.gunluk(`    durak ${d.durak + 1}: ${b.asama_ad ?? "-"} → ${karar}`);
      }
      d.durak++;
    } catch (e) {
      d.bitis = "vekil_hatasi";
      d.not = (e as Error).message;
      break;
    }
    await uyu(BEKLEME_ADIMI_MS);
  }

  if (fid) {
    await olc(k, g, d, fid, baslangic, kayit, s.hedef);
    const son = k.depo.fikir(fid);
    if (son && son.durum !== "tamamlandi" && son.durum !== "durduruldu") {
      try { k.ork.durdur(fid); } catch { /* zaten durmuş */ }
    }
  }
  d.gecti = d.hakem_gecti && d.bitis === "tamam";
  d.sure_sn = (Date.now() - t0) / 1000;
  return d;
}

/**
 * Yarıda kalan bir koşunun biten denemeleri. sonuc.json varsa oradan okunur (mod ve hedef aynı olmalı). Yoksa kayıtlardan
 * derlenir: yalnızca Kovan'ın tamamladığı fikirler alınır, hakem yeniden koşar; durak, fikrin karar adımlarından sayılır.
 */
export async function oncekiDenemeler(k: Kovan, cikti: string, gorevler: Gorev[], mod: string, hedef: Hedef, gunluk: (satir: string) => void = () => {}): Promise<Deneme[]> {
  const dosya = path.join(cikti, "sonuc.json");
  if (fs.existsSync(dosya)) {
    const kayit = JSON.parse(fs.readFileSync(dosya, "utf8")) as { baslik?: { mod?: string; hedef?: string }; denemeler?: Deneme[] };
    if (kayit.baslik?.mod !== mod || kayit.baslik?.hedef !== hedef) {
      throw new Error(`Bu klasördeki koşu '${kayit.baslik?.hedef}' hedefi ve '${kayit.baslik?.mod}' moduyla yapılmış; aynı --hedef ve --mod ile sürdür.`);
    }
    return (kayit.denemeler ?? []).filter((d) => gorevler.some((g) => g.id === d.gorev));
  }
  const denemeler: Deneme[] = [];
  const kok = path.join(cikti, "denemeler");
  for (const ad of fs.existsSync(kok) ? fs.readdirSync(kok).sort() : []) {
    const m = /^(.+)-(\d+)$/.exec(ad);
    const g = m && gorevler.find((x) => x.id === m[1]);
    const iz = path.join(kok, ad, "fikir.txt");
    if (!m || !g || !fs.existsSync(iz)) continue;
    const fid = fs.readFileSync(iz, "utf8").split("\n")[0].trim();
    const f = k.depo.fikir(fid);
    if (!f || f.durum !== "tamamlandi") continue;   // yarıda kalan ya da takılan deneme yeniden koşar
    const no = Number(m[2]);
    const adimlar = k.depo.adimlar(fid);
    const d: Deneme = { gorev: g.id, beceri: g.beceri, no, gecti: false, hakem_gecti: false, puan: 0, bitis: "tamam",
      durak: adimlar.filter((a) => a.tip === "sistem" && a.durum === "karar").length, cagri: 0, model_turu: 0, girdi_token: 0, cikti_token: 0, maliyet_usd: 0,
      sure_sn: adimlar.reduce((t, a) => t + (a.sure_sn ?? 0), 0), ihlal: 0, alan_disi: [], not: "kayıtlardan derlendi (koşu yarıda kalmıştı); süre adımların toplamı" };
    await olc(k, g, d, fid, path.join(cikti, "girdi", String(no), g.id), path.join(kok, ad), hedef);
    denemeler.push(d);
    gunluk(`  ${g.id} deneme ${no}: kayıtlardan derlendi (${d.gecti ? "geçti" : "kaldı"})`);
  }
  return denemeler;
}

export interface SinavSecenegi { kok: string; mod: string; hedef?: Hedef; devam?: boolean; gorevler: Gorev[]; tekrar: number; cikti: string; katilim?: string; dis_ayar?: string | null; gunluk?: (satir: string) => void; kovan?: Kovan }

/** Sınavı koşar; sonuc.json ve rapor.md yazar. kovan verilmezse çıktı klasöründe ayrı bir Kovan kurar ve sonunda kapatır. */
export async function sinavKos(s: SinavSecenegi): Promise<{ denemeler: Deneme[]; rapor: string }> {
  const gunluk = s.gunluk ?? (() => {});
  const hedef = s.hedef ?? "cekirdek";
  fs.mkdirSync(s.cikti, { recursive: true });
  // deneme motorunun gösteri gecikmesi (deneme_gecikme_sn) sınavda gereksiz: sıfırlanır
  const k = s.kovan ?? await kovanKur(s.kok, { ayar: { calisma_dizini: path.join(s.cikti, "calisma"), deneme_gecikme_sn: 0 }, ...(s.dis_ayar !== undefined ? { dis_ayar: s.dis_ayar } : {}), klasorAcici: () => {}, yolSecici: async () => null });
  const atlanan = s.gorevler.map((g) => ({ g, eksik: eksikAraclar(g) })).filter((x) => x.eksik.length);
  for (const { g, eksik } of atlanan) gunluk(`  ${g.id} atlandı: bu makinede ${eksik.join(", ")} yok`);
  const kosacak = s.gorevler.filter((x) => !atlanan.some((a) => a.g.id === x.id));
  const baslik = { mod: s.mod, tarih: yerelZaman().slice(0, 16), surum: k.surum, akis: hedef === "cekirdek" ? HEDEFLER.cekirdek : `${HEDEFLER.bugunku} · katılım ${s.katilim ?? k.cfg.katilim}`,
    not: [s.mod === "deneme" ? "Deneme modu: ajanlar sahte, token ve maliyet gerçek değil. Bu koşu yalnızca sınavın boru hattını sınar." : "",
      atlanan.length ? `Atlanan görev (araç yok): ${atlanan.map((x) => `${x.g.id} (${x.eksik.join(", ")})`).join("; ")}.` : ""].filter(Boolean).join(" ") || undefined };
  let rapor = "";
  let denemeler: Deneme[] = [];
  // Her denemeden sonra yazılır: koşu yarıda kesilirse biten denemeler kaybolmaz ve --devam ile sürer
  const kaydet = () => {
    const sira = (d: Deneme) => kosacak.findIndex((g) => g.id === d.gorev) * 1000 + d.no;
    denemeler.sort((a, b) => sira(a) - sira(b));
    rapor = raporMarkdown(ozetle(denemeler), baslik);
    fs.writeFileSync(path.join(s.cikti, "sonuc.json"), JSON.stringify({ baslik: { ...baslik, hedef }, ozet: ozetle(denemeler), denemeler,
      atlanan: atlanan.map((x) => ({ gorev: x.g.id, eksik: x.eksik })) }, null, 1));
    fs.writeFileSync(path.join(s.cikti, "rapor.md"), rapor);
  };
  try {
    if (s.devam) denemeler = (await oncekiDenemeler(k, s.cikti, kosacak, s.mod, hedef, gunluk)).filter((d) => d.no <= s.tekrar);
    kaydet();
    for (const g of kosacak) {
      for (let no = 1; no <= s.tekrar; no++) {
        const onceki = denemeler.find((d) => d.gorev === g.id && d.no === no);
        if (onceki) { gunluk(`  ${g.id} deneme ${no}/${s.tekrar}: önceki koşudan (${onceki.gecti ? "geçti" : "kaldı"})`); continue; }
        gunluk(`  ${g.id} (${BECERILER[g.beceri]}) deneme ${no}/${s.tekrar}`);
        const d = await denemeKos(k, g, no, { mod: s.mod, hedef, katilim: s.katilim, cikti: s.cikti, gunluk });
        denemeler.push(d);
        kaydet();
        gunluk(`    ${d.gecti ? "GEÇTİ" : "KALDI"} · hakem ${d.hakem_gecti ? "yeşil" : "kırmızı"} · bitiş ${d.bitis} · durak ${d.durak} · çağrı ${d.cagri} · ${Math.round(d.sure_sn)} sn${d.not ? ` · ${d.not}` : ""}`);
      }
    }
  } finally {
    if (!s.kovan) { await k.ork.kapat(); await k.app.close(); }
  }
  return { denemeler, rapor };
}

async function ana(): Promise<number> {
  const { values } = parseArgs({ options: { mod: { type: "string" }, gorev: { type: "string" }, beceri: { type: "string" }, tekrar: { type: "string" },
    cikti: { type: "string" }, devam: { type: "string" }, katilim: { type: "string" }, ayar: { type: "string" }, hedef: { type: "string" }, liste: { type: "boolean" }, gercek: { type: "boolean" } } });
  const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  let gorevler = gorevleriYukle(path.join(kok, "sinav"), kok);
  if (values.beceri) {
    if (!(values.beceri in BECERILER)) { console.error(`Bilinmeyen beceri: ${values.beceri} (${Object.keys(BECERILER).join(", ")})`); return 2; }
    gorevler = gorevler.filter((g) => g.beceri === (values.beceri as Beceri));
  }
  if (values.gorev) {
    const istenen = values.gorev.split(",").map((x) => x.trim()).filter(Boolean);
    const yok = istenen.filter((id) => !gorevler.some((g) => g.id === id));
    if (yok.length) { console.error(`Böyle bir görev yok: ${yok.join(", ")}. Görevler için: npm run sinav -- --liste`); return 2; }
    gorevler = gorevler.filter((g) => istenen.includes(g.id));
  }
  if (values.liste) {
    console.log(`\n  Junior sınavı: ${gorevler.length} görev\n`);
    for (const g of gorevler) console.log(`  ${g.id.padEnd(30)} ${BECERILER[g.beceri].padEnd(22)} ${g.zorluk.padEnd(6)} ${g.baslik}`);
    console.log("");
    return 0;
  }
  if (!gorevler.length) { console.error("Koşacak görev yok."); return 2; }
  const mod = values.mod ?? "deneme";
  const hedef = (values.hedef ?? "cekirdek") as Hedef;
  if (!(hedef in HEDEFLER)) { console.error(`Bilinmeyen hedef: ${values.hedef} (${Object.keys(HEDEFLER).join(", ")})`); return 2; }
  const tekrar = Number(values.tekrar ?? 1);
  if (!Number.isInteger(tekrar) || tekrar < 1 || tekrar > 20) { console.error("--tekrar 1 ile 20 arasında bir tam sayı olmalı."); return 2; }
  if (mod !== "deneme" && !values.gercek) {
    console.error(`\n  ${gorevler.length} görev x ${tekrar} deneme '${mod}' modunda gerçek model çağırır: token ya da saat harcar.` +
      "\n  Onaylıyorsan komuta --gercek ekle. Boru hattını token harcamadan sınamak için: --mod deneme\n");
    return 2;
  }
  const zaman = yerelZaman().replace(/[-:]/g, "").replace(" ", "-");
  if (values.devam && !fs.existsSync(values.devam)) { console.error(`Sürdürülecek koşu klasörü yok: ${values.devam}`); return 2; }
  const cikti = path.resolve(values.devam ?? values.cikti ?? path.join(kok, "sinav-sonuc", `${zaman}-${hedef}-${mod}`));
  console.log(`\n  Junior sınavı · ${HEDEFLER[hedef]} · mod ${mod} · ${gorevler.length} görev x ${tekrar} deneme\n  Çıktı: ${cikti}\n`);
  const { rapor } = await sinavKos({ kok, mod, hedef, devam: Boolean(values.devam), gorevler, tekrar, cikti, katilim: values.katilim, dis_ayar: values.ayar ? path.resolve(values.ayar) : undefined, gunluk: (x) => console.log(x) });
  console.log(`\n${rapor}\n  Rapor: ${path.join(cikti, "rapor.md")}\n`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  ana().then((kod) => process.exit(kod), (e) => { console.error(`\nSınav koşamadı: ${(e as Error).message}\n`); process.exit(1); });
}
