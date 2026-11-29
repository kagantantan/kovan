// Yalın akışın (proje ile çalış) döngüsü için geri bildirim. Kırmızı bir test koşusundan üç şey çıkar:
//   görülen  : çıktının tamamı değil, başarısız testler ve hata satırları (bağlam kıt; tam çıktı sistemin günlüğünde durur)
//   imza     : aynı hatayı tanıyan özet; süre, satır numarası ve geçici yol gibi her koşuda değişen parçalar atılır
//   bulgu    : yazılımcıya dönen sabit yapılı metin: BEKLENEN, GÖRÜLEN, KAPSAM
// Aynı imza art arda iki turda gelirse ajan ilerlemiyordur; döngü tur sınırını beklemeden insana döner.
import crypto from "node:crypto";

// "error" ve "exception" kelime başı aramaz: SyntaxError, TypeError, NullPointerException da hata satırıdır
const HATA_SATIRI = /(not ok\b|✖|✗|\bFAIL|\bfail(?:ed|ure|ures)?\b|error\b|exception\b|\bexpected\b|\bactual\b|\bassert|beklenen|g[oö]r[uü]len|ba[sş]ar[iı]s[iı]z|caused by)/i;
const TEMIZ_OZET = /\bfail(?:ed|ures?)?:?\s+0\b|\b0\s+(?:failed|failures?|errors?|basarisiz|başarısız)\b|failures: 0, errors: 0/i;
const YIGIN_SATIRI = /^\s+at\s/;
const GURULTU = /^\s*(?:ℹ|#)\s*(?:tests|suites|pass|cancelled|skipped|todo|duration_ms)\b/i;   // koşucunun sayaç satırları
// Fırlatılan hatanın başlığı ("SyntaxError: ...", "Error [ERR_MODULE_NOT_FOUND]: ..."); öncesindeki satırlar hatanın yeridir (dosya:satır, kaynak, ^^^)
const FIRLATILAN = /^\s*(?:Uncaught\s+)?[A-Za-z.]*(?:Error|Exception)\b(?:\s*\[[\w-]+\])?:/;
const TEST_SONUCU = /^\s*(?:[✔✓√✖✗✕]|not ok\b|ok\b|PASS\b|FAIL\b)/;

/**
 * Kırmızı test çıktısının kısa özeti: hata satırları ve ardından gelen dört satır (beklenen ve görülen değerler); fırlatılan hatanın
 * önündeki üç satır (yeri ve kaynak satırı); yığın izinin gövdesi atılır.
 */
export function kirmiziOzeti(cikti: string, enFazlaSatir = 40, enFazlaKarakter = 2500): string {
  const satirlar = (cikti ?? "").split(/\r?\n/).map((s) => s.trimEnd());
  const secilen = new Set<number>();
  satirlar.forEach((s, i) => {
    if (!HATA_SATIRI.test(s) || TEMIZ_OZET.test(s)) return;
    if (FIRLATILAN.test(s)) {
      // Önündeki satırlar hatanın yeri (dosya:satır, kaynak, ^^^); boş satırda ya da bir test sonucunda durulur
      for (let j = i - 1; j >= Math.max(0, i - 3) && satirlar[j].trim() && !TEST_SONUCU.test(satirlar[j]); j--) secilen.add(j);
    }
    for (let j = i; j <= Math.min(i + 4, satirlar.length - 1); j++) secilen.add(j);
  });
  let l: string[] = [];
  let yigin = 0;
  for (const i of [...secilen].sort((a, b) => a - b)) {
    const s = satirlar[i];
    if (!s.trim() || GURULTU.test(s)) continue;
    yigin = YIGIN_SATIRI.test(s) ? yigin + 1 : 0;
    if (yigin <= 2) l.push(s);
  }
  if (l.length < 3) l = satirlar.filter((s) => s.trim()).slice(-30);   // tanınan bir hata satırı yok: çıktının sonu
  if (l.length > enFazlaSatir) l = [...l.slice(0, enFazlaSatir - 1), `(... ${l.length - enFazlaSatir + 1} satır daha)`];
  return l.join("\n").slice(0, enFazlaKarakter);
}

/** Aynı hatayı tanıyan imza: süreler, mutlak yollar, satır ve sütun numaraları, adresler atılır. */
export function hataImzasi(metin: string): string {
  const sade = (metin ?? "").toLocaleLowerCase("tr")
    .replace(/duration_ms.*$/gm, "")
    .replace(/\(?\b\d+(?:[.,]\d+)?\s*(?:ms|sn|s)\b\)?/g, "")
    .replace(/(?:\/[^\s/:()`'"]+)+\/([^\s/:()`'"]+)/g, "$1")
    .replace(/(\.[a-z]{1,5}):\d+(?::\d+)?/g, "$1")
    .replace(/0x[0-9a-f]+/g, "")
    .replace(/\s+/g, " ").trim();
  return crypto.createHash("sha256").update(sade).digest("hex").slice(0, 16);
}

// Tek bir testin başarısız olduğunu söyleyen satır (koşucuların test başına yazdığı satırlar)
const BASARISIZ_TEST = /(^\s*not ok\b|[✖✗✕]|\bFAIL(?:ED|URE)?\b|\bBA[SŞ]ARISIZ\b)/i;
// Sayaç ve özet satırları test değildir: "10 test, 1 basarisiz", "Tests run: 3, Failures: 1", "1 failed, 3 passed"
const SAYAC = /\b\d+\s+(?:tests?\s+)?(?:failed|failures?|failing|basarisiz|başarısız)\b|\b(?:fail(?:ed|ures?|ing)?|basarisiz|başarısız)\s*[:=(]?\s*\d+\b/i;
// Testler hiç koşamadıysa (derleme, yükleme, toplama hatası) hangi testin yeşil olduğu bilinemez
const KOSAMADI = new RegExp(["ERR_MODULE_NOT_FOUND", "Cannot find module", "does not provide an export", "SyntaxError", "ReferenceError",
  "cannot find symbol", "COMPILATION ERROR", "compilation failed", "error TS\\d+", "error\\[E\\d+\\]", "build failed", "ImportError", "ModuleNotFoundError",
  "error(?:s)? (?:during|while) collect", "ERROR collecting", "package .* does not exist", "derleme hatas"].join("|"), "i");

/**
 * Çıktıdaki başarısız testler: anahtar → özgün satır. Anahtarda sayılar, süreler ve yollar atılır ki aynı test iki koşuda
 * (görülen değer değişse de) aynı anahtarı versin. Sayaç satırları ve koşucunun özetleri test sayılmaz.
 */
export function basarisizTestler(cikti: string): Map<string, string> {
  const sonuc = new Map<string, string>();
  for (const ham of (cikti ?? "").split(/\r?\n/)) {
    const s = ham.trim();
    if (!s || !BASARISIZ_TEST.test(s) || SAYAC.test(s) || TEMIZ_OZET.test(s) || GURULTU.test(s)) continue;
    const anahtar = s.toLocaleLowerCase("tr")
      .replace(/(?:\/[^\s/:()`'"]+)+\/([^\s/:()`'"]+)/g, "$1")
      .replace(/\d+(?:[.,]\d+)*/g, "")
      .replace(/\(\s*(?:ms|sn|s)?\s*\)/g, "")
      .replace(/\s+/g, " ").trim();
    if (anahtar && !sonuc.has(anahtar)) sonuc.set(anahtar, s);
  }
  return sonuc;
}

/** Kabul testi kilitlenirken görülen kırmızıların kaydı. guvenilir: testler tek tek koştu (derleme ya da yükleme hatası yok). */
export interface KirmiziTaban { anahtarlar: string[]; guvenilir: boolean }

export function kirmiziTaban(cikti: string): KirmiziTaban {
  const anahtarlar = [...basarisizTestler(cikti).keys()];
  return { anahtarlar, guvenilir: anahtarlar.length > 0 && !KOSAMADI.test(cikti ?? "") };
}

/**
 * Şimdi kırmızı olup kabul testi kilitlenirken kırmızı olmayan testler. "Önce kırmızı" takımın kırmızı olduğuna bakar;
 * o gün yeşil olan bir test (korunan davranış ya da yanlış beklenti) ancak kod değişince kırmızıya döner. Taban güvenilir
 * değilse (testler o gün koşamadıysa) boş döner: bilinmeyen şey söylenmez.
 */
export function yeniKirmizilar(taban: KirmiziTaban | null | undefined, cikti: string): string[] {
  if (!taban?.guvenilir) return [];
  const onceki = new Set(taban.anahtarlar);
  return [...basarisizTestler(cikti)].filter(([anahtar]) => !onceki.has(anahtar)).map(([, satir]) => satir).slice(0, 8);
}

/** Yazılımcıya dönen kırmızı test bulgusu: beklenen, görülen ve tamirin kapsamı. yeni: kilitlenirken kırmızı olmayan testler. */
export function kirmiziBulgusu(ad: string, komut: string, cikti: string, yeni: string[] = []): string {
  return [`### ${ad}: KIRMIZI`, `Komut: \`${komut}\``,
    "BEKLENEN: komut 0 ile biter; kilitli kabul testleri ve projenin mevcut testleri geçer.",
    "GÖRÜLEN (başarısız testler ve hata satırları; çıktının tamamı değil):", "```", kirmiziOzeti(cikti), "```",
    ...(yeni.length ? ["KİLİTLENİRKEN KIRMIZI DEĞİLDİ (kabul testi kilitlenirken bu testler başarısız görünmüyordu; değişikliğin korunan bir davranışı " +
      "bozdu ya da testin beklentisi hatalı. Hangisi olduğunu kanıtıyla yaz; test hatalıysa değiştirme, 'TEST ŞÜPHESİ:' diye bildir):",
      ...yeni.map((s) => `- ${s}`)] : []),
    "KAPSAM: yalnızca bu hatayı gider; geçen testleri ve ilgisiz kodu bozma."].join("\n");
}

const kacis = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SOZDIZIMI = /^\s*(?:Uncaught\s+)?SyntaxError\b/;
const EKSIK_PAKET = /Cannot find (?:package|module) '([^']+)' imported from (\S+)/;
const EKSIK_AD = /requested module '([^']+)' does not provide an export named/;
const goreliMi = (ad: string) => /^(?:\.{1,2}\/|\/|file:|[A-Za-z]:[\\/])/.test(ad);

/**
 * Test dosyasının kendisi yüklenemiyor mu? Sözdizimi hatası test dosyasında ya da test dosyası kurulu olmayan bir paketi
 * ("vitest", "jest") veya bir kütüphanede olmayan bir adı (node:test'ten "expect") içe alıyor. Böyle bir kırmızıyı kod
 * düzeltemez. Üretim kodundaki eksik (göreli içe alma: '../sayac.mjs' yok ya da 'kelimeSay'ı dışa aktarmıyor) beklenen
 * kırmızıdır; ona dokunulmaz. Tanınmayan biçimde null döner (emin olunmayan şey söylenmez). Dönen: kanıt satırları.
 */
export function testYuklenemiyor(cikti: string, testDosyalari: string[]): string | null {
  const adlar = [...new Set(testDosyalari.map((y) => y.split("/").pop() ?? "").filter(Boolean))];
  if (!adlar.length) return null;
  const testte = (metin: string) => adlar.some((a) => new RegExp(`(?:^|[\\s/\\\\'"\\[(])${kacis(a)}(?=$|[\\s:'")\\],])`, "m").test(metin));
  const satirlar = (cikti ?? "").split(/\r?\n/).map((s) => s.trimEnd());
  const kanit = (i: number) => satirlar.slice(Math.max(0, i - 3), i + 1).filter((s) => s.trim()).join("\n");
  for (let i = 0; i < satirlar.length; i++) {
    const s = satirlar[i];
    const paket = EKSIK_PAKET.exec(s);
    if (paket) {
      if (!goreliMi(paket[1]) && testte(paket[2])) return kanit(i);
      continue;
    }
    if (!SOZDIZIMI.test(s)) continue;
    const ad = EKSIK_AD.exec(s);
    if (ad && goreliMi(ad[1])) continue;   // üretim kodunda eksik ad: kod yazılınca geçer
    if (testte(s) || testte(satirlar.slice(Math.max(0, i - 4), i).join("\n"))) return kanit(i);
  }
  return null;
}

// Tek bir testin geçtiğini söyleyen satır: node --test ve mocha (✔), jest ve vitest (✓), TAP ("ok 1 - ad"), pytest -v ("::ad PASSED")
const GECEN_TEST = /^\s*(?:[✔✓√]\s+(.+?)|ok\s+\d+\s+-\s+(.+?)|(\S+::\S+)\s+PASSED\b.*)$/;
const SURE = /\s*\(?\b\d+(?:[.,]\d+)?\s*(?:ms|sn|s)\b\)?\s*$/;

/** Yeşil koşuda geçen testlerin adları (koşucu ad yazıyorsa; maven ve gradle gibi yalnızca sayı yazanlarda boş döner). */
export function gecenTestler(cikti: string, enFazla = 40): string[] {
  const l: string[] = [];
  for (const ham of (cikti ?? "").split(/\r?\n/)) {
    const m = GECEN_TEST.exec(ham);
    const ad = (m?.[1] ?? m?.[2] ?? m?.[3] ?? "").replace(SURE, "").trim();
    if (ad && !/^#/.test(ad) && !l.includes(ad)) l.push(ad);
    if (l.length >= enFazla) break;
  }
  return l;
}

/** Ölçüt etiketi: iş kartının 1. ölçütü K1, 2. ölçütü K2 … Kabul testi ajanı test adını bununla başlatır. */
const OLCUT_ETIKETI = /(?<![\p{L}\p{N}_])K(\d{1,2})(?!\d)/gu;

/** Metindeki ölçüt etiketlerinin numaraları (tekrarsız, sıralı). */
export function olcutEtiketleri(metin: string): number[] {
  const l = new Set<number>();
  for (const m of (metin ?? "").matchAll(OLCUT_ETIKETI)) l.add(Number(m[1]));
  return [...l].sort((a, b) => a - b);
}

export interface OlcutKaniti {
  no: number;            // 1'den başlar; etiketi K<no>
  olcut: string;
  gecen: string[];       // son yeşil koşuda geçen ve bu etiketi taşıyan testler
  kaynakta: string[];    // kilitli test dosyalarında etiketin geçtiği yerler (dosya:satır); koşucu test adını yazmıyorsa kanıt budur
}

/**
 * Teslimde "neyi kabul ediyorum" sorusunun cevabı: her kabul ölçütünün yanında onu sınayan test. Eşleme test adındaki
 * ölçüt etiketiyle (K1, K2 …) yapılır; adı yazmayan koşucularda (ör. Maven) kilitli test dosyasındaki etiket kanıttır.
 * etiketli: en az bir ölçüt bir testle eşlendi (hiçbiri eşlenmediyse testler etiketsiz yazılmış demektir).
 */
export function olcutKanitlari(kabul: string[], gecen: string[], kaynak: { yol: string; satirlar: string[] }[]):
  { olcutler: OlcutKaniti[]; bagsiz: string[]; etiketli: boolean } {
  const olcutler = kabul.map((olcut, i): OlcutKaniti => ({ no: i + 1, olcut, gecen: [], kaynakta: [] }));
  const bul = (no: number) => olcutler[no - 1];
  const bagsiz: string[] = [];
  for (const ad of gecen) {
    const numaralar = olcutEtiketleri(ad).filter((n) => bul(n));
    if (!numaralar.length) bagsiz.push(ad);
    for (const n of numaralar) bul(n).gecen.push(ad);
  }
  for (const { yol, satirlar } of kaynak) {
    satirlar.forEach((s, i) => {
      for (const n of olcutEtiketleri(s)) {
        const o = bul(n);
        if (o && o.kaynakta.length < 3 && !o.kaynakta.some((x) => x.startsWith(`${yol}:`))) o.kaynakta.push(`${yol}:${i + 1}`);
      }
    });
  }
  return { olcutler, bagsiz, etiketli: olcutler.some((o) => o.gecen.length || o.kaynakta.length) };
}

/** Bir turda denenen ve işe yaramayan yol; sonraki turun istemine girer ki ajan aynı yolu yinelemesin. */
export interface Denenen {
  asama_id: string;
  tur: number;
  zaman: string;
  imza: string;
  ne_yapildi: string;    // ajanın o turdaki özeti
  gorulen: string;       // hatanın ilk satırları
}

export function denenenlerMetni(liste: Denenen[]): string[] {
  return liste.map((d) => `- Tur ${d.tur}: ${d.ne_yapildi || "(özet yok)"} → ${d.gorulen.split("\n")[0] || "kırmızı"}`);
}
