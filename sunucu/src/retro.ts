// Retro ve dersler (yalın akış). İş teslim kapısına gelince Kovan kayıtlardan bir retro derler; model yazmaz:
// nerede takılındı, projenin sahibi neyi düzeltti, hangi aşamalar ilk turda geçti. Ders adayları projenin sahibinin
// notlarından çıkar (ya da kendisi yazar). Yalnızca kabul ettiği ders proje belleğine girer ve aynı projede başlayan
// sonraki işlerin istemine konur. Bellek çalışma klasöründe durur (calisma/.bellek/), repoya girmez.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Denenen } from "./geri-bildirim.js";
import { KovanHatasi, atomikYaz, jsonOku, kisalt } from "./ortak.js";
import type { Adim, DersAdayi, Fikir, Karar, ProjeDersi, Retro, RetroDuzeltme, RetroTakilma } from "./tipler.js";

/** Projenin sahibinin duraklarda yazdığı notun karar defterindeki başlığı (orkestratör bu başlıkla yazar). */
export const NOT_BASLIGI = "Projenin sahibinin notu";
export const DERS_UZUNLUK_SINIRI = 300;
export const PROJE_DERS_SINIRI = 40;
/** İsteme giren dersler bu kadar karakteri geçmez; sığmayanlar (en eskiler) düşer. */
export const ISTEM_DERS_SINIRI = 2000;
const BELLEK_KLASORU = ".bellek";
const AJAN_ADIMI = new Set(["uret", "inceleme", "oy"]);

/** Ders tek cümlelik bir kuraldır: satır sonları boşluğa iner, boş ya da uzun metin reddedilir. */
export function dersMetni(ham: unknown): string {
  const metin = String(ham ?? "").replace(/\s+/g, " ").trim();
  if (!metin || metin.length > DERS_UZUNLUK_SINIRI) {
    throw new KovanHatasi(`Ders tek cümlelik bir kural olmalı (en fazla ${DERS_UZUNLUK_SINIRI} karakter).`);
  }
  return metin;
}

export interface RetroGirdisi {
  fikir: Fikir;
  sonuc: Retro["sonuc"];
  zaman: string;
  asamalar: { id: string; ad: string }[];   // ajanın ürettiği aşamalar, akış sırasıyla
  adimlar: Adim[];
  kararlar: Karar[];
  denenenler: Denenen[];
  yuklenen: ProjeDersi[];
  onceki: Retro | null;                     // kararları ve elle yazılan dersleri korumak için
}

/** Retroyu kayıtlardan derler. Aynı kayıtlarla her çağrıda aynı sonucu verir; önceki retrodaki kararlar korunur. */
export function retroDerle(g: RetroGirdisi): Retro {
  const asamaAdi = new Map(g.asamalar.map((a) => [a.id, a.ad]));
  const takilmalar: RetroTakilma[] = [];
  let onceki: Denenen | null = null;
  for (const d of g.denenenler) {
    const yinelendi = Boolean(onceki && onceki.asama_id === d.asama_id && onceki.tur === d.tur - 1 && onceki.imza === d.imza);
    takilmalar.push({ asama_ad: asamaAdi.get(d.asama_id) ?? d.asama_id, tur: d.tur,
      ne: yinelendi ? "Aynı hata iki tur üst üste geldi" : "Testler kırmızı kaldı", kanit: d.gorulen });
    onceki = d;
  }
  for (const s of g.adimlar) {
    if (s.tip === "sistem" && s.durum === "ihlal") takilmalar.push({ asama_ad: s.asama_ad, tur: s.tur, ne: "Sınır ihlali", kanit: s.ozet });
  }

  const duzeltmeler: RetroDuzeltme[] = g.kararlar
    .filter((k) => k.baslik === NOT_BASLIGI && (k.karar_veren ?? "insan") === "insan" && k.cevap.trim())
    .map((k) => ({ zaman: k.zaman, asama_ad: k.asama_ad, not: k.cevap.trim() }));

  const kirmizi = new Set(g.denenenler.map((d) => d.asama_id));
  const ilkSeferde = g.asamalar.filter((a) => {
    const uretim = g.adimlar.filter((s) => s.asama_id === a.id && s.tip === "uret");
    return uretim.length > 0 && Math.max(...uretim.map((s) => s.tur)) === 1 && !kirmizi.has(a.id);
  }).map((a) => a.ad);

  // Adaylar: her not bir aday (kimliği sırasından; notlar deftere yalnızca eklenir, sıra değişmez). Karar ve düzeltilmiş metin korunur.
  const eski = new Map((g.onceki?.adaylar ?? []).map((a) => [a.id, a]));
  const adaylar: DersAdayi[] = duzeltmeler.map((d, i) => {
    const id = `N${i + 1}`;
    const o = eski.get(id);
    return { id, metin: o?.metin ?? kisalt(d.not.replace(/\s+/g, " "), DERS_UZUNLUK_SINIRI), kanit: `${d.asama_ad ?? "Teslim"}: projenin sahibinin notu`,
      kaynak: "not", karar: o?.karar ?? "bekliyor" };
  });
  adaylar.push(...(g.onceki?.adaylar ?? []).filter((a) => a.kaynak === "elle"));

  return {
    fikir_id: g.fikir.id, zaman: g.zaman, sonuc: g.sonuc,
    sayilar: {
      ajan_cagrisi: g.adimlar.filter((s) => AJAN_ADIMI.has(s.tip)).length,
      kirmizi_tur: g.denenenler.length,
      not: duzeltmeler.length,
      sure_sn: Math.round(g.adimlar.filter((s) => s.tip !== "sistem").reduce((t, s) => t + (s.sure_sn ?? 0), 0) * 10) / 10,
      maliyet_usd: g.fikir.maliyet_usd,
    },
    yuklenen_dersler: g.yuklenen.map((d) => d.id),
    takilmalar, duzeltmeler, ilk_seferde: ilkSeferde, adaylar,
  };
}

const SONUC_ETIKETI: Record<Retro["sonuc"], string> = { teslimde: "teslim kapısında, kararın bekleniyor", kabul_edildi: "kabul edildi" };
const KARAR_ETIKETI: Record<DersAdayi["karar"], string> = { bekliyor: "bekliyor", kabul: "kabul", atildi: "atıldı" };
const hucre = (s: string) => s.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();

/** Retronun okunur hali (belgeler/retro.md). */
export function retroBelgesi(r: Retro, baslik: string): string {
  const p = [`# ${baslik}: retro`, "",
    "Bu belgeyi Kovan kayıtlardan derledi; model yazmadı. Ders adaylarından yalnızca kabul ettiklerin projenin sonraki işlerine taşınır.", "",
    `- Sonuç: ${SONUC_ETIKETI[r.sonuc]}`,
    `- Sayılar: ${r.sayilar.ajan_cagrisi} ajan çağrısı, ${r.sayilar.kirmizi_tur} kırmızı tur, ${r.sayilar.not} not, ${r.sayilar.sure_sn.toLocaleString("tr-TR")} sn`,
    `- Bu işe yüklenen proje dersleri: ${r.yuklenen_dersler.length ? r.yuklenen_dersler.join(", ") : "yok"}`, "",
    "## Nerede takıldık"];
  if (r.takilmalar.length) {
    p.push("| Aşama | Tur | Ne oldu | Kanıt |", "|---|---|---|---|", ...r.takilmalar.map((t) => `| ${hucre(t.asama_ad)} | ${t.tur} | ${t.ne} | ${hucre(t.kanit)} |`));
  } else p.push("Takılma yok.");
  p.push("", "## Sen neyi düzelttin");
  if (r.duzeltmeler.length) p.push("| Aşama | Notun |", "|---|---|", ...r.duzeltmeler.map((d) => `| ${hucre(d.asama_ad ?? "Teslim")} | ${hucre(d.not)} |`));
  else p.push("Not yazmadın.");
  p.push("", "## İlk seferde geçen aşamalar", r.ilk_seferde.length ? r.ilk_seferde.join(", ") : "Yok.", "", "## Ders adayları");
  if (r.adaylar.length) {
    p.push("| No | Ders | Kanıt | Karar |", "|---|---|---|---|", ...r.adaylar.map((a) => `| ${a.id} | ${hucre(a.metin)} | ${hucre(a.kanit)} | ${KARAR_ETIKETI[a.karar]} |`));
  } else p.push("Ders adayı yok.");
  return p.join("\n") + "\n";
}

// ------------------------------- proje belleği -------------------------------

/** Projenin bellekteki anahtarı: asıl klasörün tam yolundan türetilir (aynı klasör, aynı bellek). */
export function projeAnahtari(projeYolu: string): string {
  const tam = path.resolve(projeYolu);
  const yol = process.platform === "win32" || process.platform === "darwin" ? tam.toLocaleLowerCase("en") : tam;
  return crypto.createHash("sha256").update(yol).digest("hex").slice(0, 16);
}

/** Projenin bellek klasörü (calisma/.bellek/<anahtar>/): dersler ve proje haritası burada durur. */
export const bellekKlasoru = (calisma: string, projeYolu: string) => path.join(calisma, BELLEK_KLASORU, projeAnahtari(projeYolu));
const bellekDosyasi = (calisma: string, projeYolu: string) => path.join(bellekKlasoru(calisma, projeYolu), "dersler.json");

export function projeDersleriOku(calisma: string, projeYolu: string): ProjeDersi[] {
  return jsonOku<{ dersler: ProjeDersi[] }>(bellekDosyasi(calisma, projeYolu), { dersler: [] }).dersler ?? [];
}

function projeDersleriYaz(calisma: string, projeYolu: string, dersler: ProjeDersi[]): void {
  const dosya = bellekDosyasi(calisma, projeYolu);
  fs.mkdirSync(path.dirname(dosya), { recursive: true });
  atomikYaz(dosya, JSON.stringify({ proje: path.resolve(projeYolu), dersler }, null, 2));
}

/** Dersi proje belleğine ekler; aynı kimlik varsa metnini günceller. Sınır dolduysa reddeder. */
export function projeDersiEkle(calisma: string, projeYolu: string, ders: ProjeDersi): ProjeDersi[] {
  const dersler = projeDersleriOku(calisma, projeYolu);
  const i = dersler.findIndex((d) => d.id === ders.id);
  if (i < 0 && dersler.length >= PROJE_DERS_SINIRI) {
    throw new KovanHatasi(`Bu projede ${PROJE_DERS_SINIRI} ders var; yenisini eklemeden önce işe yaramayanları sil.`);
  }
  if (i < 0) dersler.push(ders); else dersler[i] = { ...dersler[i], metin: ders.metin, kanit: ders.kanit };
  projeDersleriYaz(calisma, projeYolu, dersler);
  return dersler;
}

/** Dersi proje belleğinden siler; yoksa hiçbir şey yapmaz. Silindiyse true döner. */
export function projeDersiSil(calisma: string, projeYolu: string, id: string): boolean {
  const dersler = projeDersleriOku(calisma, projeYolu);
  const kalan = dersler.filter((d) => d.id !== id);
  if (kalan.length === dersler.length) return false;
  projeDersleriYaz(calisma, projeYolu, kalan);
  return true;
}

/** İsteme girecek dersleri seçer: en yeniler önce, karakter sınırına kadar; çıktı eklenme sırasıyladır. */
export function istemeGirenDersler(dersler: ProjeDersi[]): ProjeDersi[] {
  const secilen: ProjeDersi[] = [];
  let toplam = 0;
  for (const d of [...dersler].reverse()) {
    toplam += d.metin.length + d.id.length + 6;
    if (toplam > ISTEM_DERS_SINIRI) break;
    secilen.unshift(d);
  }
  return secilen;
}

/** İstemin "Proje dersleri" bölümü; ders yoksa boş. */
export function derslerBolumu(dersler: ProjeDersi[]): string[] {
  if (!dersler.length) return [];
  return ["", "### Proje dersleri", "Bu projedeki önceki işlerden çıkan, projenin sahibinin onayladığı kurallar. Bu işte de uy. " +
    "Bir ders iş kartındaki kabul ölçütüyle çelişiyorsa ölçüt geçerlidir; çelişkiyi özetinde `DERS ŞÜPHESİ:` diye bildir.",
    ...dersler.map((d) => `- [${d.id}] ${d.metin}`), ""];
}
