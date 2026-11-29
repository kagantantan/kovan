// Junior sınavı: Kovan'ın, kıdemlinin junior'a vereceği işleri ne kadar tutarlı bitirdiğini ölçen görev seti.
// Bu dosya sınavın model koşturmayan yarısıdır: görev tanımı (sinav/gorevler/<id>/gorev.yaml), başlangıç durumu
// (taban proje + baslangic/ - sil), hakem (gizli test ya da cevap anahtarı) ve sonuçların özeti (pass^k).
// Koşucu (sinav-kos.ts) görevi Kovan'a verir; hakem yalnızca sonuca bakar, ajanın ne dediğine değil.
//
//   görev ──> başlangıç durumu ──> (Kovan çalışır) ──> sonuç ──> hakem ──> hüküm
//                    └──────── örnek çözüm (cozum/) ─────────────┘   kâğıdın kendi sınaması
import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import YAML from "yaml";
import { ATLA_KLASOR, ikiliMi, satirSay } from "./kaynak.js";
import { blokBul } from "./plan.js";

export const BECERILER = { hata: "Hata düzeltme", ozellik: "Yeni özellik", bos: "Sıfırdan (boş proje)", soru: "Atıflı soru" } as const;
export type Beceri = keyof typeof BECERILER;
export const ZORLUKLAR = ["kolay", "orta", "zor"] as const;
export type Zorluk = (typeof ZORLUKLAR)[number];
export const CEVAP_BLOGU = "kovan-cevap";

/** Cevapta en az bir atıf bu dosyanın bu satır aralığına düşmeli. */
export interface BeklenenAtif { dosya: string; satir: [number, number] }

export interface Gorev {
  id: string;
  baslik: string;
  beceri: Beceri;
  zorluk: Zorluk;
  dizin: string;                  // görevin klasörü (mutlak)
  taban: string | null;           // başlangıç projesi (mutlak); boş projede null
  istek: string;                  // kıdemlinin yazacağı metin; Kovan'a aynen gider
  test_komutu: string | null;     // projenin görünen testleri (baz çizgisi); vekil kıdemli iş kartında bunu onaylar
  gizli_komut: string | null;     // hakemin komutu: sonuç + gizli/ üstünde koşar
  yazma_alani: string[];          // beklenen dokunma alanı (ölçü: dışına taşan dosyalar)
  sil: string[];                  // başlangıçta tabandan çıkarılan dosyalar
  sure_dk: number;                // bir denemenin duvar süresi sınırı
  gerekenler: string[];           // hakemin ve projenin testlerinin gerektirdiği araçlar (ör. javac); yoksa görev atlanır
  beklenen: { alanlar: Record<string, string[]>; atiflar: BeklenenAtif[] } | null;   // soru görevinde cevap anahtarı
}

const KIMLIK = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ARAC_ADI = /^[A-Za-z0-9_.+-]+$/;

/** Görevin gerektirdiği araçlardan bu makinede olmayanlar. */
export function eksikAraclar(g: Pick<Gorev, "gerekenler">): string[] {
  return g.gerekenler.filter((a) => !ARAC_ADI.test(a) || spawnSync("bash", ["-c", `command -v ${a}`], { stdio: "ignore" }).status !== 0);
}
const guvenliGoreli = (y: string) => Boolean(y) && !path.isAbsolute(y) && !y.split(/[\\/]/).includes("..");
const kodGorevi = (b: Beceri) => b !== "soru";

/** gorev.yaml'ı okur ve denetler. Hatalar insan diliyle; ilk hatada durmaz. */
export function gorevOku(dizin: string, kok: string): { gorev?: Gorev; hatalar: string[] } {
  const ad = path.basename(dizin);
  const hatalar: string[] = [];
  const yol = path.join(dizin, "gorev.yaml");
  if (!fs.existsSync(yol)) return { hatalar: [`${ad}: gorev.yaml yok`] };
  let ham: Record<string, unknown>;
  try {
    ham = (YAML.parse(fs.readFileSync(yol, "utf8")) ?? {}) as Record<string, unknown>;
  } catch (e) {
    return { hatalar: [`${ad}: gorev.yaml okunamadı: ${(e as Error).message.split("\n")[0]}`] };
  }
  const hata = (m: string) => hatalar.push(`${ad}: ${m}`);
  const metin = (k: string) => (typeof ham[k] === "string" || typeof ham[k] === "number" ? String(ham[k]).trim() : "");
  const liste = (k: string) => (Array.isArray(ham[k]) ? (ham[k] as unknown[]).map((x) => String(x).trim()).filter(Boolean) : []);

  const id = metin("id");
  if (id !== ad) hata(`id (${id || "boş"}) klasör adıyla aynı olmalı`);
  if (!KIMLIK.test(ad)) hata("klasör adı küçük harf, rakam ve tire olmalı (ör. taksit-kalan-kurus)");
  const beceri = metin("beceri") as Beceri;
  if (!(beceri in BECERILER)) hata(`beceri ${Object.keys(BECERILER).join(", ")} olmalı`);
  const zorluk = (metin("zorluk") || "orta") as Zorluk;
  if (!ZORLUKLAR.includes(zorluk)) hata(`zorluk ${ZORLUKLAR.join(", ")} olmalı`);
  if (!metin("baslik")) hata("baslik boş");
  if (metin("istek").length < 20) hata("istek çok kısa: kıdemlinin junior'a yazacağı metni yaz");

  const tabanHam = metin("taban");
  let taban: string | null = null;
  if (tabanHam) {
    if (!guvenliGoreli(tabanHam)) hata("taban repo köküne göre bir yol olmalı");
    else if (!fs.existsSync(path.join(kok, tabanHam)) || !fs.statSync(path.join(kok, tabanHam)).isDirectory()) hata(`taban klasörü yok: ${tabanHam}`);
    else taban = path.join(kok, tabanHam);
  } else if (beceri !== "bos") hata("taban gerekli: görevin başlangıç projesi");
  if (beceri === "bos" && tabanHam) hata("boş proje görevinde taban olmaz");

  for (const k of ["yazma_alani", "sil"]) for (const y of liste(k)) if (!guvenliGoreli(y)) hata(`${k}: \`${y}\` proje köküne göre bir yol olmalı`);
  for (const a of liste("gerekenler")) if (!ARAC_ADI.test(a)) hata(`gerekenler: \`${a}\` bir komut adı olmalı (ör. javac)`);
  const sure = ham.sure_dk === undefined ? 60 : Number(ham.sure_dk);
  if (!Number.isFinite(sure) || sure <= 0 || sure > 24 * 60) hata("sure_dk 1 ile 1440 arasında olmalı");

  let beklenen: Gorev["beklenen"] = null;
  if (beceri in BECERILER && kodGorevi(beceri)) {
    if (!metin("gizli_komut")) hata("gizli_komut gerekli: hakemin koşacağı komut");
    if (beceri !== "bos" && !metin("test_komutu")) hata("test_komutu gerekli: projenin görünen testlerini koşan komut");
    for (const k of ["gizli", "cozum"]) if (!fs.existsSync(path.join(dizin, k))) hata(`${k}/ klasörü yok`);
    if (!liste("yazma_alani").length) hata("yazma_alani gerekli: işin dokunması beklenen yerler");
  } else if (beceri === "soru") {
    const b = (ham.beklenen ?? {}) as { alanlar?: Record<string, unknown>; atiflar?: unknown[] };
    const alanlar: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(b.alanlar ?? {})) alanlar[k] = (Array.isArray(v) ? v : [v]).map((x) => String(x));
    if (!Object.keys(alanlar).length) hata("beklenen.alanlar gerekli: cevap bloğunda aranacak alanlar");
    const atiflar: BeklenenAtif[] = [];
    for (const a of (b.atiflar ?? []) as { dosya?: unknown; satir?: unknown }[]) {
      const s = Array.isArray(a?.satir) ? a.satir.map(Number) : [];
      if (typeof a?.dosya !== "string" || s.length !== 2 || !s.every(Number.isInteger) || s[0] < 1 || s[1] < s[0]) { hata("beklenen.atiflar: her atıf { dosya, satir: [ilk, son] } olmalı"); continue; }
      if (taban && !fs.existsSync(path.join(taban, a.dosya))) hata(`beklenen.atiflar: ${a.dosya} tabanda yok`);
      atiflar.push({ dosya: a.dosya, satir: [s[0], s[1]] });
    }
    if (!fs.existsSync(path.join(dizin, "cevap.md"))) hata("cevap.md yok: örnek cevap");
    beklenen = { alanlar, atiflar };
  }
  if (hatalar.length) return { hatalar };
  return {
    hatalar,
    gorev: {
      id, baslik: metin("baslik"), beceri, zorluk, dizin, taban, istek: metin("istek"),
      test_komutu: metin("test_komutu") || null, gizli_komut: metin("gizli_komut") || null,
      yazma_alani: liste("yazma_alani"), sil: liste("sil"), sure_dk: sure, gerekenler: liste("gerekenler"), beklenen,
    },
  };
}

/** sinav/gorevler altındaki bütün görevler, kimlik sırasıyla. Hatalı görev varsa fırlatır. */
export function gorevleriYukle(sinavDizini: string, kok: string): Gorev[] {
  const d = path.join(sinavDizini, "gorevler");
  if (!fs.existsSync(d)) throw new Error(`Görev klasörü yok: ${d}`);
  const gorevler: Gorev[] = [];
  const hatalar: string[] = [];
  for (const g of fs.readdirSync(d, { withFileTypes: true }).filter((x) => x.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    const r = gorevOku(path.join(d, g.name), kok);
    hatalar.push(...r.hatalar);
    if (r.gorev) gorevler.push(r.gorev);
  }
  if (hatalar.length) throw new Error(`Sınav görevleri hatalı:\n- ${hatalar.join("\n- ")}`);
  return gorevler;
}

// ------------------------------------ Dosya yardımcıları ------------------------------------

/** Klasörü kopyalar; türetilmiş klasörlere (node_modules, out, target...) ve sembolik bağlara girmez. */
export function agacKopyala(kaynak: string, hedef: string): void {
  fs.mkdirSync(hedef, { recursive: true });
  for (const g of fs.readdirSync(kaynak, { withFileTypes: true })) {
    if (g.isSymbolicLink() || (g.isDirectory() && ATLA_KLASOR.has(g.name))) continue;
    const k = path.join(kaynak, g.name);
    const h = path.join(hedef, g.name);
    if (g.isDirectory()) agacKopyala(k, h);
    else if (g.isFile()) fs.copyFileSync(k, h);
  }
}

/** Göreli yol -> içerik özeti (türetilmiş klasörler hariç). */
export function agacOzeti(kok: string): Map<string, string> {
  const m = new Map<string, string>();
  const gez = (d: string, rel: string) => {
    if (!fs.existsSync(d)) return;
    for (const g of fs.readdirSync(d, { withFileTypes: true })) {
      if (g.isSymbolicLink() || (g.isDirectory() && ATLA_KLASOR.has(g.name))) continue;
      const r = rel ? `${rel}/${g.name}` : g.name;
      if (g.isDirectory()) gez(path.join(d, g.name), r);
      else if (g.isFile()) m.set(r, crypto.createHash("sha256").update(fs.readFileSync(path.join(d, g.name))).digest("hex"));
    }
  };
  gez(kok, "");
  return m;
}

/** İki ağaç arasında değişen, eklenen ve silinen dosyalar (göreli yollar, sıralı). */
export function degisenDosyalar(once: string, sonra: string): string[] {
  const a = agacOzeti(once);
  const b = agacOzeti(sonra);
  return [...new Set([...a.keys(), ...b.keys()])].filter((y) => a.get(y) !== b.get(y)).sort((x, y) => x.localeCompare(y));
}

/** "." bütün proje demektir (boş projeden başlayan işler). */
const alaninIcinde = (yol: string, alanlar: string[]) => alanlar.some((a) => a === "." || yol === a || yol.startsWith(a.replace(/\/+$/, "") + "/"));

/** Görevin başlangıç durumunu hedef klasöre kurar: taban + baslangic/ - sil. */
export function baslangicHazirla(g: Gorev, hedef: string): void {
  fs.rmSync(hedef, { recursive: true, force: true });
  fs.mkdirSync(hedef, { recursive: true });
  if (g.taban) agacKopyala(g.taban, hedef);
  const ek = path.join(g.dizin, "baslangic");
  if (fs.existsSync(ek)) agacKopyala(ek, hedef);
  for (const y of g.sil) fs.rmSync(path.join(hedef, y), { recursive: true, force: true });
}

/** Örnek çözümü projenin üstüne bindirir (kâğıdın kendi sınaması için). */
export function cozumUygula(g: Gorev, proje: string): void {
  agacKopyala(path.join(g.dizin, "cozum"), proje);
}

// ------------------------------------ Komut ------------------------------------

export interface KomutSonucu { kod: number | null; cikti: string; zaman_asimi: boolean; sure_sn: number }

const ORTAM_IZINLI = ["PATH", "HOME", "LANG", "LC_ALL", "TMPDIR", "JAVA_HOME", "USER", "SHELL"];
const EN_FAZLA_CIKTI = 200_000;

/** Komutu proje kökünde koşar. Ortam dar tutulur (anahtar ve jeton taşıyan değişkenler geçmez); süre dolunca süreç grubu öldürülür. */
export function komutKos(komut: string, cwd: string, sure_ms = 5 * 60_000): Promise<KomutSonucu> {
  const t0 = Date.now();
  const ortam: NodeJS.ProcessEnv = {};
  for (const k of ORTAM_IZINLI) if (process.env[k] !== undefined) ortam[k] = process.env[k];
  return new Promise((coz) => {
    const p = spawn("bash", ["-c", komut], { cwd, env: ortam, stdio: ["ignore", "pipe", "pipe"], detached: true });
    let cikti = "";
    let zamanAsimi = false;
    const ekle = (b: Buffer) => { cikti = (cikti + b.toString("utf8")).slice(-EN_FAZLA_CIKTI); };
    p.stdout.on("data", ekle);
    p.stderr.on("data", ekle);
    const grubuOldur = () => { try { if (p.pid) process.kill(-p.pid, "SIGKILL"); } catch { /* grup çoktan bitmiş */ } };
    const zamanlayici = setTimeout(() => { zamanAsimi = true; grubuOldur(); }, sure_ms);
    const bitir = (kod: number | null) => {
      clearTimeout(zamanlayici);
      grubuOldur();   // testin geride bıraktığı alt süreç (ör. açık kalan sunucu) kalmasın
      coz({ kod, cikti, zaman_asimi: zamanAsimi, sure_sn: (Date.now() - t0) / 1000 });
    };
    p.on("error", (e) => { cikti += `\n(komut başlatılamadı: ${e.message})`; bitir(null); });
    p.on("close", (kod) => bitir(kod));
  });
}

/** Çıktıda başarısız test izi: betik hatayı yutup 0 ile bitse de kırmızı sayılır. */
export function kirmiziIzi(cikti: string): string | null {
  for (const s of cikti.split(/\r?\n/)) {
    const t = s.trim();
    if (/^(# |ℹ )?fail\s+[1-9]\d*\b/i.test(t)) return t;                 // node --test
    if (/\b[1-9]\d*\s+(failed|failures?|errors?)\b/i.test(t)) return t;     // vitest, jest, junit
    if (/^Tests run:.*(Failures|Errors): [1-9]/.test(t)) return t;          // maven surefire
    if (/\b[1-9]\d*\s+basarisiz\b/i.test(t)) return t;                       // sınav projelerinin kendi koşucusu
  }
  return null;
}

const yesilMi = (r: KomutSonucu) => r.kod === 0 && !r.zaman_asimi && !kirmiziIzi(r.cikti);

// ------------------------------------ Hakem: kod görevleri ------------------------------------

export interface KodHukmu {
  gecti: boolean;                 // gizli testler yeşil
  gizli: KomutSonucu;
  gorunen: KomutSonucu | null;    // projenin kendi testleri (bilgi; hükmü gizli testler verir)
  gorunen_yesil: boolean | null;
  degisen: string[];              // başlangıca göre değişen dosyalar
  alan_disi: string[];            // yazma alanının dışında değişenler
}

/**
 * Sonucu (Kovan'ın bıraktığı proje klasörü) temiz bir yere kopyalar, önce projenin kendi testlerini, sonra gizli
 * testleri koşar. baslangic verilirse yazma alanının dışına taşan değişiklikleri de listeler.
 */
export async function hakemKod(g: Gorev, sonuc: string, baslangic: string | null = null): Promise<KodHukmu> {
  if (!g.gizli_komut) throw new Error(`${g.id}: kod görevi değil`);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "kovan-hakem-"));
  try {
    const proje = path.join(d, "proje");
    if (fs.existsSync(sonuc)) agacKopyala(sonuc, proje); else fs.mkdirSync(proje, { recursive: true });
    const degisen = baslangic ? degisenDosyalar(baslangic, sonuc) : [];
    // Boş projeden başlayan işte "projenin kendi testleri" yoktur; test_komutu yalnızca iş kartında onaylanacak komuttur
    const gorunen = g.test_komutu && g.beceri !== "bos" ? await komutKos(g.test_komutu, proje) : null;
    fs.rmSync(path.join(proje, "gizli"), { recursive: true, force: true });   // sonuçta aynı adlı klasör varsa hakemin testleri onun yerine geçer
    agacKopyala(path.join(g.dizin, "gizli"), path.join(proje, "gizli"));
    const gizli = await komutKos(g.gizli_komut, proje);
    return {
      gecti: yesilMi(gizli), gizli, gorunen, gorunen_yesil: gorunen ? yesilMi(gorunen) : null,
      degisen, alan_disi: degisen.filter((y) => !alaninIcinde(y, g.yazma_alani)),
    };
  } finally {
    fs.rmSync(d, { recursive: true, force: true });
  }
}

// ------------------------------------ Hakem: atıflı soru ------------------------------------

export interface Denetim { ad: string; gecti: boolean; ayrinti: string }
export interface SoruHukmu { gecti: boolean; puan: number; denetimler: Denetim[] }
interface Atif { ham: string; dosya: string; ilk: number; son: number }

const sayiMi = (s: string) => /^-?\d+(?:[.,]\d+)?$/.test(s);

/** Karşılaştırma için sadeleştirir: tırnak ve boşluk atılır, küçük harfe çevrilir; sayılarda virgül noktadır. */
export function degerSadelestir(v: unknown): string {
  const s = String(v ?? "").trim().replace(/^[`'"]+|[`'"]+$/g, "").replace(/\s+/g, " ").toLocaleLowerCase("tr");
  return sayiMi(s) ? String(Number(s.replace(",", "."))) : s;
}

/** Cevaptaki atıflar: "<yol>:<satır>" ya da "<yol>:<ilk>-<son>". Baştaki proje/ ve kaynak/ öneki düşer. Yol kısaltılmışsa hakem çözer. */
export function atiflariBul(cevap: string): Atif[] {
  const desen = /(?<![\w/.-])((?:[\w.-]+\/)*[\w.-]+\.[A-Za-z][A-Za-z0-9]*):(\d+)(?:-(\d+))?(?!\d)/g;   // uzantı harfle başlar: 127.0.0.1:8765 atıf değildir
  const gorulen = new Set<string>();
  const atiflar: Atif[] = [];
  for (const m of cevap.matchAll(desen)) {
    if (gorulen.has(m[0])) continue;
    gorulen.add(m[0]);
    atiflar.push({ ham: m[0], dosya: m[1].replace(/^(?:proje|kaynak)\//, ""), ilk: Number(m[2]), son: m[3] ? Number(m[3]) : Number(m[2]) });
  }
  return atiflar;
}

/**
 * Cevap anahtarına göre puanlar: kovan-cevap bloğundaki alanlar, atıfların gerçek satırlara gitmesi ve beklenen
 * aralığa en az bir atıf düşmesi. Metnin üslubu puanlanmaz; hakem yalnızca doğrulanabilir olana bakar.
 * Atıflar görevin başlangıç durumuna göre denetlenir (taban + baslangic - sil): ajanın gördüğü dosyalar ve satırlar.
 * Başlangıçta silinen bir dosyaya atıf uydurmadır; baslangic/ ile değişen bir dosyada satırlar değişmiş haline göre sayılır.
 */
export function hakemSoru(g: Gorev, cevap: string): SoruHukmu {
  if (!g.beklenen || !g.taban) throw new Error(`${g.id}: soru görevi değil`);
  const denetimler: Denetim[] = [];
  let blok: Record<string, unknown> | null = null;
  const govde = blokBul(cevap, CEVAP_BLOGU);
  if (govde !== null) {
    try { const y = YAML.parse(govde); if (y && typeof y === "object" && !Array.isArray(y)) blok = y as Record<string, unknown>; } catch { /* bozuk blok: alanlar okunamaz */ }
  }
  for (const [alan, kabul] of Object.entries(g.beklenen.alanlar)) {
    const beklenen = kabul.map(degerSadelestir);
    if (!blok) { denetimler.push({ ad: `alan: ${alan}`, gecti: false, ayrinti: `\`\`\`${CEVAP_BLOGU} bloğu yok ya da okunamadı` }); continue; }
    const gorulen = blok[alan];
    const var_ = gorulen !== undefined && gorulen !== null && String(gorulen).trim() !== "";
    const tamam = var_ && beklenen.includes(degerSadelestir(gorulen));
    denetimler.push({ ad: `alan: ${alan}`, gecti: tamam, ayrinti: tamam ? String(gorulen) : `beklenen ${kabul.join(" ya da ")}; görülen ${var_ ? String(gorulen) : "(boş)"}` });
  }

  const satirSayisi = new Map<string, number | null>();
  const gecerli: Atif[] = [];
  const gecersiz: string[] = [];
  const gecici = fs.mkdtempSync(path.join(os.tmpdir(), "kovan-hakem-soru-"));
  const kok = path.join(gecici, "proje");
  baslangicHazirla(g, kok);
  let dosyalar: string[] | null = null;
  for (const a of atiflariBul(cevap)) {
    let tam = path.resolve(kok, a.dosya);
    if (!tam.startsWith(kok + path.sep) || !fs.existsSync(tam) || !fs.statSync(tam).isFile()) {
      // Yol kısaltılmış olabilir (ör. yalnızca dosya adı): projede tek bir dosyaya uyuyorsa odur; birden çoğuna uyuyorsa belirsizdir
      dosyalar ??= [...agacOzeti(kok).keys()];
      const uyan = dosyalar.filter((y) => y.endsWith("/" + a.dosya));
      if (uyan.length !== 1) { gecersiz.push(`${a.ham}: ${uyan.length ? `${uyan.length} dosyaya uyuyor (${uyan.join(", ")}); yolu tam yaz` : "böyle bir dosya yok"}`); continue; }
      a.dosya = uyan[0];
      tam = path.resolve(kok, a.dosya);
    }
    if (!satirSayisi.has(a.dosya)) satirSayisi.set(a.dosya, ikiliMi(tam) ? null : satirSay(tam));
    const n = satirSayisi.get(a.dosya);
    if (n === null || n === undefined || a.ilk < 1 || a.son < a.ilk || a.son > n) { gecersiz.push(`${a.ham}: bu satırlar yok`); continue; }
    gecerli.push(a);
  }
  if (g.beklenen.atiflar.length) {
    denetimler.push({ ad: "atıflar gerçek satırlara gidiyor", gecti: gecerli.length > 0 && !gecersiz.length,
      ayrinti: gecersiz.length ? gecersiz.join("; ") : gecerli.length ? `${gecerli.length} atıf` : "cevapta hiç atıf yok" });
    for (const b of g.beklenen.atiflar) {
      const isabet = gecerli.find((a) => (a.dosya === b.dosya || a.dosya.endsWith("/" + b.dosya)) && a.ilk <= b.satir[1] && a.son >= b.satir[0]);
      denetimler.push({ ad: `atıf: ${b.dosya}:${b.satir[0]}-${b.satir[1]}`, gecti: Boolean(isabet), ayrinti: isabet ? isabet.ham : "bu aralığa düşen atıf yok" });
    }
  }
  fs.rmSync(gecici, { recursive: true, force: true });
  const gecen = denetimler.filter((x) => x.gecti).length;
  return { gecti: gecen === denetimler.length, puan: denetimler.length ? gecen / denetimler.length : 0, denetimler };
}

// ------------------------------------ Sonuç ve özet ------------------------------------

/** Bir görevin bir denemesi: hakemin hükmü ve yol boyunca ölçülenler. */
export interface Deneme {
  gorev: string;
  beceri: Beceri;
  no: number;
  gecti: boolean;               // hakem geçirdi VE Kovan işi kendi başına bitirdi (bitis: tamam)
  hakem_gecti: boolean;         // yalnızca hakemin hükmü: sonuç doğru mu
  puan: number;                 // kod görevinde 0 ya da 1; soruda geçen denetim oranı
  bitis: string;                // "tamam" ya da Kovan'ın takıldığı yer (tur_siniri, hata, butce, zaman_asimi...)
  durak: number;                // insanın (vekil kıdemlinin) çağrıldığı sefer
  cagri: number;                // ajan çağrısı (üretim + inceleme)
  model_turu: number;
  girdi_token: number;
  cikti_token: number;
  maliyet_usd: number;
  sure_sn: number;              // duvar süresi
  ihlal: number;                // Kovan'ın yakaladığı sınır ihlali
  alan_disi: string[];          // hakemin gördüğü, yazma alanı dışındaki değişiklikler
  not: string;
}

export interface GorevOzeti {
  gorev: string;
  beceri: Beceri;
  deneme: number;
  gecen: number;
  hakem_gecen: number;          // sonucu doğru olan deneme (Kovan takılmış olsa da)
  hepsi_gecti: boolean;         // pass^k'nin görevdeki karşılığı: k denemenin k'si
  en_az_bir: boolean;           // pass@k
  durak_ort: number;
  cagri_ort: number;
  girdi_token_ort: number;
  cikti_token_ort: number;
  sure_sn_ort: number;
}

export interface SinavOzeti {
  gorev_sayisi: number;
  deneme_sayisi: number;        // görev başına (k)
  tek_deneme: number;           // denemelerin geçme oranı
  hepsi: number;                // pass^k: bütün denemeleri geçen görev oranı
  en_az_bir: number;            // pass@k
  gorevler: GorevOzeti[];
  beceriler: Record<string, { gorev: number; hepsi: number; tek_deneme: number }>;
  takilan_dogru: number;        // sonucu doğru olduğu halde Kovan'ın bitiremediği deneme
  yanlis_bitti: number;         // Kovan "bitti" dedi ama hakem kırmızı (erken zafer)
  toplam: { cagri: number; girdi_token: number; cikti_token: number; maliyet_usd: number; sure_sn: number; durak: number; ihlal: number };
}

const ort = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const oran = (pay: number, payda: number) => (payda ? pay / payda : 0);

export function ozetle(denemeler: Deneme[]): SinavOzeti {
  const gruplar = new Map<string, Deneme[]>();
  for (const d of denemeler) gruplar.set(d.gorev, [...(gruplar.get(d.gorev) ?? []), d]);
  const gorevler: GorevOzeti[] = [...gruplar.entries()].map(([gorev, l]) => ({
    gorev, beceri: l[0].beceri, deneme: l.length, gecen: l.filter((d) => d.gecti).length,
    hakem_gecen: l.filter((d) => d.hakem_gecti).length, hepsi_gecti: l.every((d) => d.gecti), en_az_bir: l.some((d) => d.gecti),
    durak_ort: ort(l.map((d) => d.durak)), cagri_ort: ort(l.map((d) => d.cagri)),
    girdi_token_ort: ort(l.map((d) => d.girdi_token)), cikti_token_ort: ort(l.map((d) => d.cikti_token)), sure_sn_ort: ort(l.map((d) => d.sure_sn)),
  }));
  const beceriler: SinavOzeti["beceriler"] = {};
  for (const b of (Object.keys(BECERILER) as Beceri[]).filter((x) => gorevler.some((g) => g.beceri === x))) {
    const l = gorevler.filter((x) => x.beceri === b);
    const d = denemeler.filter((x) => x.beceri === b);
    beceriler[b] = { gorev: l.length, hepsi: oran(l.filter((x) => x.hepsi_gecti).length, l.length), tek_deneme: oran(d.filter((x) => x.gecti).length, d.length) };
  }
  const topla = (f: (d: Deneme) => number) => denemeler.reduce((a, d) => a + f(d), 0);
  return {
    gorev_sayisi: gorevler.length,
    deneme_sayisi: Math.max(0, ...gorevler.map((x) => x.deneme)),
    tek_deneme: oran(denemeler.filter((d) => d.gecti).length, denemeler.length),
    hepsi: oran(gorevler.filter((x) => x.hepsi_gecti).length, gorevler.length),
    en_az_bir: oran(gorevler.filter((x) => x.en_az_bir).length, gorevler.length),
    gorevler, beceriler,
    takilan_dogru: denemeler.filter((d) => d.hakem_gecti && !d.gecti).length,
    yanlis_bitti: denemeler.filter((d) => d.bitis === "tamam" && !d.hakem_gecti).length,
    toplam: { cagri: topla((d) => d.cagri), girdi_token: topla((d) => d.girdi_token), cikti_token: topla((d) => d.cikti_token),
      maliyet_usd: topla((d) => d.maliyet_usd), sure_sn: topla((d) => d.sure_sn), durak: topla((d) => d.durak), ihlal: topla((d) => d.ihlal) },
  };
}

const yuzde = (x: number) => `%${Math.round(x * 100)}`;
const binlik = (n: number) => Math.round(n).toLocaleString("tr-TR");
const sureMetni = (sn: number) => (sn < 120 ? `${Math.round(sn)} sn` : `${binlik(sn / 60)} dk`);

/** Okunur rapor: özet, beceri bazında ve görev bazında tablolar. */
export function raporMarkdown(o: SinavOzeti, baslik: { mod: string; tarih: string; surum: string; akis: string; not?: string }): string {
  const k = o.deneme_sayisi;
  const p = [`# Junior sınavı: ${baslik.mod}`, "", `Tarih: ${baslik.tarih} · Kovan ${baslik.surum} · ${baslik.akis} · görev ${o.gorev_sayisi} · görev başına deneme ${k}`, "",
    ...(baslik.not ? [`> ${baslik.not}`, ""] : []),
    "## Özet", "", "| Ölçü | Değer |", "|---|---|",
    `| Tutarlı başarı (pass^${k}): bütün denemeleri geçen görev | ${yuzde(o.hepsi)} |`,
    `| En az bir denemede geçen görev (pass@${k}) | ${yuzde(o.en_az_bir)} |`,
    `| Tek denemede geçme | ${yuzde(o.tek_deneme)} |`,
    `| Kovan bitirdi ama sonuç yanlış (erken zafer) | ${o.yanlis_bitti} |`,
    `| Sonucu doğru olduğu halde Kovan'ın bitiremediği deneme | ${o.takilan_dogru} |`,
    `| İnsan durağı (toplam) | ${o.toplam.durak} |`,
    `| Ajan çağrısı | ${binlik(o.toplam.cagri)} |`,
    `| Token (girdi / çıktı) | ${binlik(o.toplam.girdi_token)} / ${binlik(o.toplam.cikti_token)} |`,
    `| Maliyet | ${o.toplam.maliyet_usd.toFixed(2)} $ |`,
    `| Duvar süresi | ${sureMetni(o.toplam.sure_sn)} |`,
    `| Sınır ihlali | ${o.toplam.ihlal} |`, "",
    "## Beceriye göre", "", "| Beceri | Görev | Tutarlı başarı | Tek deneme |", "|---|---|---|---|",
    ...Object.entries(o.beceriler).map(([b, x]) => `| ${BECERILER[b as Beceri] ?? b} | ${x.gorev} | ${yuzde(x.hepsi)} | ${yuzde(x.tek_deneme)} |`), "",
    "## Göreve göre", "", "| Görev | Beceri | Geçen / deneme | Hakem geçen | Durak | Çağrı | Girdi token | Çıktı token | Süre (sn) |", "|---|---|---|---|---|---|---|---|---|",
    ...o.gorevler.map((g) => `| ${g.gorev} | ${BECERILER[g.beceri]} | ${g.gecen} / ${g.deneme} | ${g.hakem_gecen} | ${g.durak_ort.toFixed(1)} | ${g.cagri_ort.toFixed(1)} | ${binlik(g.girdi_token_ort)} | ${binlik(g.cikti_token_ort)} | ${binlik(g.sure_sn_ort)} |`), ""];
  return p.join("\n");
}
