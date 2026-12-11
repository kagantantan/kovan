// Yamanın ekranda satır satır gösterilen hali: hangi dosyada hangi satır eklendi, hangisi silindi, kaçıncı satırda.
// Kaynak yamanın kendisidir (cikti/degisiklik.patch; projeye uygulanacak olan). Ayrıca bir karşılaştırma yapılmaz:
// ekranda görülen ile uygulanan aynı metindir. Model çağrılmaz. Büyük yamada gösterim kısaltılır, sayılar tam kalır.
import type { Fark, FarkDosyasi, FarkParcasi, YamaOzeti } from "./tipler.js";

/** Bir dosyada gösterilen satır sayısı; kalanı yama dosyasında okunur. */
export const FARK_DOSYA_SINIRI = 1500;
/** Bütün yamada gösterilen satır sayısı. */
export const FARK_TOPLAM_SINIRI = 6000;
/** Bu boyuttan büyük yamanın yalnızca başı okunur (sayılar da okunan kısma göredir). */
export const FARK_BOYUT_SINIRI = 8_000_000;
const SATIR_UZUNLUGU = 1000;

const PARCA_BASLIGI = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

/** "diff --git a/<yol> b/<yol>" satırından yol. İki yarı aynıdır (Kovan böyle yazar); boşluklu yol da doğru bölünür. */
function basliktanYol(satir: string): string {
  const govde = satir.slice("diff --git ".length);
  const n = (govde.length - 5) / 2;   // "a/" + yol + " b/" + yol
  if (Number.isInteger(n) && n > 0 && govde.startsWith("a/") && govde.slice(2 + n, 5 + n) === " b/" && govde.slice(2, 2 + n) === govde.slice(5 + n)) {
    return govde.slice(2, 2 + n);
  }
  return /^a\/(.+?) b\//.exec(govde)?.[1] ?? govde;
}

const kirp = (s: string) => (s.length > SATIR_UZUNLUGU ? `${s.slice(0, SATIR_UZUNLUGU)}…` : s);
const bosDosya = (yol: string): FarkDosyasi => ({ yol, durum: "degisti", ayri: false, eklenen: 0, silinen: 0, parcalar: [], kesildi: false });

/**
 * Birleşik diff metnini dosyalara, parçalara ve satırlara ayırır. Parçanın gövdesi başlığındaki satır sayısı kadar sürer;
 * böylece içeriği "--- " ya da "diff --git" ile başlayan bir satır (ör. silinen bir SQL yorumu) başlık sanılmaz.
 */
export function farkCoz(yama: string): FarkDosyasi[] {
  const dosyalar: FarkDosyasi[] = [];
  let d: FarkDosyasi | null = null;
  let p: FarkParcasi | null = null;
  let eski = 0;
  let yeni = 0;
  let kalanEski = 0;
  let kalanYeni = 0;
  const satirlar = yama.split("\n");
  if (satirlar.at(-1) === "") satirlar.pop();
  for (const ham of satirlar) {
    const s = ham.endsWith("\r") && !(kalanEski > 0 || kalanYeni > 0) ? ham.slice(0, -1) : ham;
    if (d && p && (kalanEski > 0 || kalanYeni > 0)) {
      const isaret = s[0] ?? " ";
      const metin = kirp(s.slice(1));
      if (isaret === "+") { p.satirlar.push({ tur: "ekle", eski: null, yeni: yeni++, metin }); kalanYeni--; d.eklenen++; }
      else if (isaret === "-") { p.satirlar.push({ tur: "sil", eski: eski++, yeni: null, metin }); kalanEski--; d.silinen++; }
      else if (isaret === "\\") p.satirlar.push({ tur: "not", eski: null, yeni: null, metin: "Dosyanın sonunda satır sonu yok" });
      else { p.satirlar.push({ tur: "ayni", eski: eski++, yeni: yeni++, metin }); kalanEski--; kalanYeni--; }
      continue;
    }
    if (s.startsWith("\\") && p) { p.satirlar.push({ tur: "not", eski: null, yeni: null, metin: "Dosyanın sonunda satır sonu yok" }); continue; }
    if (s.startsWith("diff --git ")) { d = bosDosya(basliktanYol(s)); dosyalar.push(d); p = null; continue; }
    if (s.startsWith("--- ")) {
      // Başlıksız (diff --git satırı olmayan) yamada dosya buradan başlar
      if (!d || d.parcalar.length) { d = bosDosya(s.slice(4).replace(/^a\//, "")); dosyalar.push(d); p = null; }
      if (s.slice(4) === "/dev/null") d.durum = "eklendi";
      continue;
    }
    if (s.startsWith("+++ ") && d && !d.parcalar.length) {
      if (s.slice(4) === "/dev/null") d.durum = "silindi";
      else if (d.yol === "/dev/null") d.yol = s.slice(4).replace(/^b\//, "");
      continue;
    }
    if (!d) continue;
    if (s.startsWith("new file mode")) { d.durum = "eklendi"; continue; }
    if (s.startsWith("deleted file mode")) { d.durum = "silindi"; continue; }
    const m = PARCA_BASLIGI.exec(s);
    if (!m) continue;
    kalanEski = m[2] === undefined ? 1 : Number(m[2]);
    kalanYeni = m[4] === undefined ? 1 : Number(m[4]);
    // Birleşik diff kuralı: satır sayısı 0 ise başlangıç bir eksik yazılır (ör. yeni dosyada -0,0)
    eski = kalanEski === 0 ? Number(m[1]) + 1 : Number(m[1]);
    yeni = kalanYeni === 0 ? Number(m[3]) + 1 : Number(m[3]);
    p = { eski_bas: eski, yeni_bas: yeni, satirlar: [] };
    d.parcalar.push(p);
  }
  return dosyalar;
}

/** Gösterim sınırı: uzun dosya ve büyük yama kısaltılır (kesildi işaretiyle); eklenen ve silinen sayıları tam kalır. */
export function farkSinirla(dosyalar: FarkDosyasi[], dosyaSiniri = FARK_DOSYA_SINIRI, toplamSiniri = FARK_TOPLAM_SINIRI): FarkDosyasi[] {
  let kalanToplam = toplamSiniri;
  return dosyalar.map((d) => {
    let kalan = Math.min(dosyaSiniri, kalanToplam);
    const parcalar: FarkParcasi[] = [];
    let kesildi = d.kesildi;
    for (const p of d.parcalar) {
      if (kalan <= 0) { kesildi = true; break; }
      if (p.satirlar.length > kalan) { parcalar.push({ ...p, satirlar: p.satirlar.slice(0, kalan) }); kalan = 0; kesildi = true; break; }
      parcalar.push(p);
      kalan -= p.satirlar.length;
    }
    kalanToplam -= parcalar.reduce((t, p) => t + p.satirlar.length, 0);
    return { ...d, parcalar, kesildi };
  });
}

/**
 * Yama metni ile yama özetinden (hangi dosya eklendi, silindi, yamaya girmedi) ekranda gösterilecek farkı derler.
 * Dosyaların sırası ve durumu özetten gelir; yamaya girmeyen (ikili, UTF-8 olmayan) dosyalar satırsız görünür.
 */
export function farkDerle(yama: string, ozet: YamaOzeti, yarim = false): Fark {
  const cozulen = new Map(farkCoz(yama).map((d) => [d.yol, d]));
  const dosyalar: FarkDosyasi[] = ozet.dosyalar.map((o) => {
    const c = o.ayri ? undefined : cozulen.get(o.yol);
    cozulen.delete(o.yol);
    return { ...(c ?? bosDosya(o.yol)), durum: o.durum, ayri: o.ayri };
  });
  dosyalar.push(...cozulen.values());   // özet ile yama ayrışmışsa (beklenmez) yamadaki dosya yine görünür
  const sinirli = farkSinirla(dosyalar);
  return {
    dosya: ozet.dosya, dosyalar: sinirli,
    eklenen: dosyalar.reduce((t, d) => t + d.eklenen, 0), silinen: dosyalar.reduce((t, d) => t + d.silinen, 0),
    kesildi: yarim || sinirli.some((d) => d.kesildi),
  };
}
