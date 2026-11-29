// Yalın akışın (proje ile çalış) döngüsü için geri bildirim. Kırmızı bir test koşusundan üç şey çıkar:
//   görülen  : çıktının tamamı değil, başarısız testler ve hata satırları (bağlam kıt; tam çıktı sistemin günlüğünde durur)
//   imza     : aynı hatayı tanıyan özet; süre, satır numarası ve geçici yol gibi her koşuda değişen parçalar atılır
//   bulgu    : yazılımcıya dönen sabit yapılı metin: BEKLENEN, GÖRÜLEN, KAPSAM
// Aynı imza art arda iki turda gelirse ajan ilerlemiyordur; döngü tur sınırını beklemeden insana döner.
import crypto from "node:crypto";

const HATA_SATIRI = /(not ok\b|✖|✗|\bFAIL|\bfail(?:ed|ure|ures)?\b|\berror\b|\bexception\b|\bexpected\b|\bactual\b|\bassert|beklenen|g[oö]r[uü]len|ba[sş]ar[iı]s[iı]z|caused by)/i;
const TEMIZ_OZET = /\bfail(?:ed|ures?)?:?\s+0\b|\b0\s+(?:failed|failures?|errors?|basarisiz|başarısız)\b|failures: 0, errors: 0/i;
const YIGIN_SATIRI = /^\s+at\s/;
const GURULTU = /^\s*(?:ℹ|#)\s*(?:tests|suites|pass|cancelled|skipped|todo|duration_ms)\b/i;   // koşucunun sayaç satırları

/** Kırmızı test çıktısının kısa özeti: hata satırları ve ardından gelen dört satır (beklenen ve görülen değerler); yığın izinin gövdesi atılır. */
export function kirmiziOzeti(cikti: string, enFazlaSatir = 40, enFazlaKarakter = 2500): string {
  const satirlar = (cikti ?? "").split(/\r?\n/).map((s) => s.trimEnd());
  const secilen = new Set<number>();
  satirlar.forEach((s, i) => {
    if (!HATA_SATIRI.test(s) || TEMIZ_OZET.test(s)) return;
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
