// Ajan çıktısındaki yapılandırılmış bloklar:
//   ```kovan-plan     Proje Yöneticisi'nin teslim planı: sıralı iş kalemleri (P1, P2...) ve bağımlılıkları
//   ```kovan-gelisim  Ürün Sahibi'nin gelişim önerileri (G1, G2...)
//   ```kovan-adr      Mimar'ın mimari karar kayıtları (ADR-1, ADR-2...): her biri en az iki seçenekle
//   ```kovan-is       Keşfin iş önerisi (mevcut proje): tür, boyut, taraf başına yazma ve test alanı
//   ```kovan-ozet     Aşamanın karar özeti: kapıda madde madde onaylanır, Büyük Birader önceki aşamaları bunlardan izler
// Bloklar YAML ya da JSON olabilir. Hatalar insan diliyle döner; üreten ajana bulgu olarak gider.
import YAML from "yaml";
import { guvenliYol, type Asama } from "./akislar.js";
import { altinda } from "./ortak.js";
import type { Adr, AdrSecenegi, GelisimOnerisi, IsBoyutu, IsKaydi, IsOnerisi, IsTarafi, IsTuru, Kosul, OzetMaddesi, PlanKalemi } from "./tipler.js";

export const EN_FAZLA_KALEM = 8;
export const EN_FAZLA_ONERI = 5;

export function blokBul(metin: string, ad: string): string | null {
  const m = new RegExp("```" + ad + "[ \\t]*\\n([\\s\\S]*?)```").exec(metin ?? "");
  return m ? m[1] : null;
}

function liste(govde: string, anahtar: string): { liste?: Record<string, unknown>[]; hata?: string } {
  let ham: unknown;
  try { ham = YAML.parse(govde); } catch (e) { return { hata: `blok okunamadı (YAML/JSON): ${(e as Error).message.split("\n")[0]}` }; }
  const l = Array.isArray(ham) ? ham : (ham as Record<string, unknown> | null)?.[anahtar];
  if (!Array.isArray(l) || !l.length) return { hata: "blok boş ya da liste değil" };
  return { liste: l as Record<string, unknown>[] };
}

const dizi = (v: unknown): string[] =>
  (Array.isArray(v) ? v : v === undefined || v === null || v === "" ? [] : String(v).split(",")).map((x) => String(x).trim()).filter(Boolean);

const metin = (v: unknown): string => (Array.isArray(v) ? v.map(String).join("; ") : v === undefined || v === null ? "" : String(v)).trim();

/** ```kovan-plan bloğunu okur, denetler ve bağımlılık sırasına dizer. */
export function planCikar(belge: string, gelistiriciler: string[]): { kalemler?: PlanKalemi[]; hatalar?: string[] } {
  const govde = blokBul(belge, "kovan-plan");
  if (govde === null) return { hatalar: ["Belgede ```kovan-plan bloğu yok. Kalemleri bu blokta listele."] };
  const l = liste(govde, "kalemler");
  if (!l.liste) return { hatalar: [`kovan-plan ${l.hata}. En az bir kalem olmalı.`] };
  const hatalar: string[] = [];
  if (l.liste.length > EN_FAZLA_KALEM) hatalar.push(`En fazla ${EN_FAZLA_KALEM} kalem olabilir (${l.liste.length} var); küçük kalemleri birleştir.`);
  const kalemler: PlanKalemi[] = [];
  const idler = new Set<string>();
  l.liste.slice(0, EN_FAZLA_KALEM).forEach((k, i) => {
    const id = metin(k?.id).toUpperCase();
    const yer = id || `${i + 1}. kalem`;
    if (!/^P\d{1,2}$/.test(id)) hatalar.push(`${yer}: id P1, P2 biçiminde olmalı.`);
    else if (idler.has(id)) hatalar.push(`${id}: aynı id iki kez kullanılmış.`);
    idler.add(id);
    const baslik = metin(k?.baslik);
    if (!baslik) hatalar.push(`${yer}: baslik boş.`);
    const gelistirici = metin(k?.gelistirici);
    if (!gelistiriciler.includes(gelistirici)) hatalar.push(`${yer}: gelistirici şunlardan biri olmalı: ${gelistiriciler.join(", ")} ('${gelistirici || "-"}' yazılmış).`);
    const kapsam = metin(k?.kapsam);
    if (!kapsam) hatalar.push(`${yer}: kapsam boş.`);
    kalemler.push({ id, baslik, gelistirici, bagimli: dizi(k?.bagimli).map((x) => x.toUpperCase()), kabul: dizi(k?.kabul), kapsam });
  });
  for (const k of kalemler) {
    for (const b of k.bagimli) {
      if (b === k.id) hatalar.push(`${k.id}: kendine bağımlı olamaz.`);
      else if (!idler.has(b)) hatalar.push(`${k.id}: bağımlı olduğu '${b}' diye bir kalem yok.`);
    }
  }
  if (hatalar.length) return { hatalar };
  const sirali = sirala(kalemler);
  if (!sirali) return { hatalar: ["Bağımlılıklarda döngü var; kalemler bir sıraya dizilemiyor."] };
  return { kalemler: sirali };
}

/** Bağımlılık sırası (topolojik); eşitlikte planın kendi sırası korunur. Döngü varsa null. */
export function sirala(kalemler: PlanKalemi[]): PlanKalemi[] | null {
  const kalan = [...kalemler];
  const sonuc: PlanKalemi[] = [];
  const bitti = new Set<string>();
  while (kalan.length) {
    const i = kalan.findIndex((k) => k.bagimli.every((b) => bitti.has(b)));
    if (i < 0) return null;
    const [k] = kalan.splice(i, 1);
    sonuc.push(k);
    bitti.add(k.id);
  }
  return sonuc;
}

/** Kalemin klasör ve aşama kimliği: p1; ikinci sürümden sonra v2-p1 (önceki sürümün testleriyle çakışmasın). */
export function kalemKimligi(kalemId: string, surum = 1): string {
  return (surum > 1 ? `v${surum}-` : "") + kalemId.toLowerCase();
}

/** Kalemler aşamasının adımlarını her kalem için somut aşamalara açar (yer tutucular doldurulur). */
export function kalemleriGenislet(sablon: Asama, kalemler: PlanKalemi[], surum = 1): Asama[] {
  return kalemler.flatMap((k) => {
    const g = sablon.gelistiriciler[k.gelistirici];
    const kk = kalemKimligi(k.id, surum);
    const degerler: Record<string, string> = {
      kalem: k.id, kalem_kucuk: kk, baslik: k.baslik, kapsam: k.kapsam, kabul: k.kabul.join(", ") || "-",
      bagimli: k.bagimli.join(", ") || "yok", gelistirici: k.gelistirici, alan: g?.alan ?? "", taraf: g?.taraf ?? "",
    };
    const yaz = (s: string) => s.replace(/\{([a-z_]+)\}/g, (m, ad: string) => degerler[ad] ?? m);
    return sablon.adimlar.map((a): Asama => ({
      ...a,
      id: `${kk}-${a.id}`,
      ad: `${k.id} ${a.ad}`,
      ajan: a.ajan ? yaz(a.ajan) : null,
      gorev: yaz(a.gorev),
      girdiler: a.girdiler.map(yaz),
      cikti: a.cikti ? yaz(a.cikti) : null,
      yazabilir: a.yazabilir.map(yaz),
      kilitle: a.kilitle.map(yaz),
      dogrulama: a.dogrulama.filter((v) => !v.taraf || v.taraf === g?.taraf)
        .map((v) => ({ ...v, ad: yaz(v.ad), komut: v.komut ? yaz(v.komut) : null, odak: yaz(v.odak) })),
      soru: yaz(a.soru),
      geri_donus: null,
      taraf: g?.taraf ?? null,
      kalem: { id: k.id, baslik: k.baslik },
    }));
  });
}

// ------------------------------ mevcut proje üzerinde iş ------------------------------
export const IS_TURLERI: Record<IsTuru, string> = { hata: "Hata düzeltme", ozellik: "Yeni özellik", entegrasyon: "Entegrasyon", soru: "Soru" };
/** Kod değişikliği olan iş türleri (öneri kartında seçilebilenler). Soru yalnızca yalın akışta, ajanın sınıflandırmasıyla gelir. */
export const KOD_IS_TURLERI = (Object.keys(IS_TURLERI) as IsTuru[]).filter((t) => t !== "soru");
export const IS_BOYUTLARI: Record<IsBoyutu, string> = { kucuk: "Küçük", orta: "Orta", buyuk: "Büyük" };
export const IS_TARAFLARI = ["be", "fe"];
export const EN_FAZLA_YAZMA_YOLU = 12;
export const EN_FAZLA_KABUL = 12;
const PROJE = "proje";   // proje.ts'teki PROJE_KLASORU ile aynı (plan.ts dosya sistemi modüllerini içe almaz)

const duz = (v: unknown) => metin(v).toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c");
const TUR_ADLARI: Record<string, IsTuru> = { hata: "hata", bug: "hata", ozellik: "ozellik", feature: "ozellik", entegrasyon: "entegrasyon",
  soru: "soru", question: "soru", analiz: "soru" };
const SORU_YALNIZ_YALIN = "tur: soru yalnızca 'Proje ile çalış' akışında geçerli; bu akışta tür hata, ozellik ya da entegrasyon olmalı.";
const BOYUT_ADLARI: Record<string, IsBoyutu> = { kucuk: "kucuk", s: "kucuk", orta: "orta", m: "orta", buyuk: "buyuk", l: "buyuk" };

/** Öneri kartındaki yol: güvenli, proje/ altında ve projenin tamamı değil. Hata varsa metni döner. */
function isYolu(ham: unknown, yer: string, tamami = false): { yol?: string; hata?: string } {
  // Ret mesajı ne yazılacağını örnekle söyler: küçük model örneksiz mesajı düzeltemeyip aynı hatayı yineledi
  const test = yer.endsWith("test_alani");
  const ornek = test ? `ör. \`${PROJE}/test\` ya da projenin test klasörü (\`${PROJE}/src/test/java/...\`)` : `ör. \`${PROJE}/src\` ya da \`${PROJE}/src/hesap.mjs\``;
  let y: string;
  try { y = guvenliYol(ham); } catch { return { hata: `${yer}: geçersiz yol '${metin(ham)}' (mutlak yol ve '..' olmaz); ${PROJE}/ ile başlayan göreli bir yol yaz, ${ornek}.` }; }
  if (/[{}*?\[\]]/.test(y)) return { hata: `${yer}: '${y}' joker ya da yer tutucu içeremez; klasör ya da dosya yolu yaz, ${ornek}.` };
  if (y === PROJE) {
    if (tamami) return { yol: y };
    return { hata: test
      ? `${yer}: projenin tamamı verilemez. Test alanı kabul testinden sonra kilitlenir; kod yazılacak yerle aynı olamaz. Yeni testlerin yazılacağı alt klasörü yaz, ${ornek}.`
      : `${yer}: projenin tamamı verilemez; işin değiştireceği klasör ya da dosyaları yaz, ${ornek}.` };
  }
  if (!altinda(y, PROJE)) return { hata: `${yer}: '${y}' ${PROJE}/ altında olmalı; yolun başına ${PROJE}/ ekle, ${ornek}.` };
  return { yol: y };
}

/** Öneri kartının iç tutarlılığı (ajanın önerisi ve senin değiştirdiğin hali aynı denetimden geçer). */
export function isDenetle(is: IsOnerisi, secenek: IsSecenegi = {}): string[] {
  // Soru: kod ve test değişmez; taraf, yazma alanı ve kabul ölçütü aranmaz
  if (is.tur === "soru") return secenek.yalin ? [] : [SORU_YALNIZ_YALIN];
  const hatalar: string[] = [];
  const taraflar = Object.keys(is.taraflar);
  if (!taraflar.length) hatalar.push(`En az bir taraf olmalı (${IS_TARAFLARI.join(", ")}).`);
  if (secenek.yalin) {
    if (taraflar.length > 1) hatalar.push("Bu akışta iş tek tarafta olur (be ya da fe); iki tarafı da etkiliyorsa işi ikiye böl.");
  } else if (is.boyut === "kucuk" && taraflar.length > 1) hatalar.push("Küçük iş tek tarafta olur; iki tarafı da etkiliyorsa boyut en az orta olmalı.");
  return hatalar;
}

/** yalin: yalın akış (boyut sorulmaz, kabul ölçütleri zorunlu, tek taraf). bos: boş proje (yazma alanı projenin tamamı olabilir). */
export interface IsSecenegi { yalin?: boolean; bos?: boolean }

/**
 * kovan-is bloğundaki serbest metinli alanları (gerekce, kabul maddeleri) tırnağa alır. Düz yazılmış bir ölçüt YAML'ı bozabilir
 * (": " bloğu okunmaz kılar) ya da sessizce eşlemeye dönüşür ("Sıfır bakiyede: 0.00 döner"); tırnaklı hali yazıldığı gibi okunur.
 */
export function isGovdesiniOnar(govde: string): string {
  const tirnakla = (s: string) => JSON.stringify(s.trim());   // JSON dizgesi geçerli bir YAML çift tırnaklı dizgedir
  // Tırnaklı bir değerin ardından açıklama gelmişse (- "ölçüt" (örnek: ...)) YAML okuyamaz: tırnak içi ve açıklama tek metin olur
  const tirnakSonrasi = (s: string): string | null => {
    const m = /^(["'])((?:(?!\1).)*)\1\s+(\S.*)$/.exec(s.trim());
    return m && !m[3].startsWith("#") ? `${m[2]} ${m[3]}` : null;
  };
  const duzDeger = (s: string) => !/^["'|>\[{]/.test(s.trim()) || tirnakSonrasi(s) !== null;
  const tirnakla2 = (s: string) => tirnakla(tirnakSonrasi(s) ?? s);
  let kabulGirintisi: number | null = null;
  return govde.split(/\r?\n/).map((s) => {
    const g = /^(\s*)(gerekce|deneme):[ \t]+(\S.*)$/.exec(s);
    if (g) { kabulGirintisi = null; return duzDeger(g[3]) ? `${g[1]}${g[2]}: ${tirnakla2(g[3])}` : s; }
    const k = /^(\s*)kabul:\s*$/.exec(s);
    if (k) { kabulGirintisi = k[1].length; return s; }
    if (kabulGirintisi === null) return s;
    const m = /^(\s*)-[ \t]+(\S.*)$/.exec(s);
    if (m && m[1].length >= kabulGirintisi) return duzDeger(m[2]) ? `${m[1]}- ${tirnakla2(m[2])}` : s;
    if (s.trim() && !/^\s*#/.test(s) && /^(\s*)/.exec(s)![1].length <= kabulGirintisi) kabulGirintisi = null;   // liste bitti
    return s;
  }).join("\n");
}

/** ```kovan-is bloğunu okur ve denetler. */
export function isCikar(belge: string, secenek: IsSecenegi = {}): { is?: IsOnerisi; hatalar?: string[] } {
  const govde = blokBul(belge, "kovan-is");
  if (govde === null) return { hatalar: ["Belgede ```kovan-is bloğu yok. İş önerisini (tur, boyut, gerekce, taraflar) bu blokta yaz."] };
  let ham: Record<string, unknown> | null;
  // Önce serbest metinleri tırnağa alınmış haliyle oku; o okunamazsa bloğun kendisini dene (hata mesajı ajanın yazdığına göre olsun)
  try { ham = YAML.parse(isGovdesiniOnar(govde)); } catch {
    try { ham = YAML.parse(govde); } catch (e) { return { hatalar: [`kovan-is blok okunamadı (YAML/JSON): ${(e as Error).message.split("\n")[0]}`] }; }
  }
  if (!ham || typeof ham !== "object" || Array.isArray(ham)) return { hatalar: ["kovan-is bloğu bir eşleme olmalı: tur, boyut, gerekce, taraflar."] };
  const hatalar: string[] = [];
  const tur = TUR_ADLARI[duz(ham.tur)];
  const turler = secenek.yalin ? Object.keys(IS_TURLERI) : KOD_IS_TURLERI;
  if (!tur) hatalar.push(`tur şunlardan biri olmalı: ${turler.join(", ")} ('${metin(ham.tur) || "-"}' yazılmış).`);
  const boyut = BOYUT_ADLARI[duz(ham.boyut)] ?? (secenek.yalin ? "kucuk" : undefined);
  if (!boyut) hatalar.push(`boyut şunlardan biri olmalı: ${Object.keys(IS_BOYUTLARI).join(", ")} ('${metin(ham.boyut) || "-"}' yazılmış).`);
  const gerekce = metin(ham.gerekce);
  if (!gerekce) hatalar.push("gerekce boş: türü ve boyutu neden böyle seçtiğini bir iki cümleyle yaz.");
  // Soru: cevap belgenin kendisidir. Kod ve test değişmeyeceği için taraf, yazma alanı ve kabul ölçütü okunmaz (yazılmışsa yok sayılır).
  if (tur === "soru") {
    if (!secenek.yalin) return { hatalar: [SORU_YALNIZ_YALIN] };
    return hatalar.length ? { hatalar } : { is: { tur, boyut: "kucuk", gerekce, taraflar: {} } };
  }
  const taraflar: Record<string, IsTarafi> = {};
  const hamTaraflar = ham.taraflar && typeof ham.taraflar === "object" && !Array.isArray(ham.taraflar) ? ham.taraflar as Record<string, any> : {};
  for (const [ad, t] of Object.entries(hamTaraflar)) {
    const taraf = duz(ad);
    if (!IS_TARAFLARI.includes(taraf)) { hatalar.push(`taraflar: '${ad}' diye bir taraf yok (${IS_TARAFLARI.join(", ")}).`); continue; }
    const yollar = dizi(t?.yazma_alani);
    if (!yollar.length) hatalar.push(`${taraf}: yazma_alani boş; etkilenen klasör ya da dosyaları yaz.`);
    if (yollar.length > EN_FAZLA_YAZMA_YOLU) hatalar.push(`${taraf}: yazma_alani en fazla ${EN_FAZLA_YAZMA_YOLU} yol olabilir (${yollar.length} var); ortak üst klasörü ver.`);
    const yazma: string[] = [];
    for (const y of yollar.slice(0, EN_FAZLA_YAZMA_YOLU)) {
      const r = isYolu(y, `${taraf}.yazma_alani`, secenek.bos);
      if (r.hata) hatalar.push(r.hata); else if (!yazma.includes(r.yol!)) yazma.push(r.yol!);
    }
    const test = isYolu(t?.test_alani, `${taraf}.test_alani`);
    if (!metin(t?.test_alani)) hatalar.push(`${taraf}: test_alani boş; yeni testlerin yazılacağı klasörü yaz.`);
    else if (test.hata) hatalar.push(test.hata);
    taraflar[taraf] = { yazma_alani: yazma, test_alani: test.yol ?? "" };
  }
  // Kabul ölçütleri: işin bittiğini gösteren, test edilebilir cümleler. Liste olmalı; düz metin virgülden bölünmez.
  const kabul = (Array.isArray(ham.kabul) ? ham.kabul : []).map((x) => metin(x)).filter(Boolean);
  if (ham.kabul !== undefined && ham.kabul !== null && !Array.isArray(ham.kabul)) hatalar.push("kabul bir liste olmalı: her ölçüt ayrı bir madde.");
  else if (secenek.yalin && !kabul.length) hatalar.push("kabul boş: işin bittiğini gösteren ölçütleri liste olarak yaz; her biri test edilebilir tek bir cümle olsun.");
  if (kabul.length > EN_FAZLA_KABUL) hatalar.push(`kabul en fazla ${EN_FAZLA_KABUL} ölçüt olabilir (${kabul.length} var); ölçütleri birleştir ya da işi böl.`);
  // Deneme komutu isteğe bağlı bir öneridir: kullanıcı iş kartında onaylamadan yürürlüğe girmez, onaylanmadan koşmaz
  const deneme = metin(ham.deneme);
  if (deneme && (/[\r\n]/.test(deneme) || deneme.length > 300)) hatalar.push("deneme tek satırlık bir komut olmalı (en fazla 300 karakter); proje komutla çalıştırılamıyorsa satırı yazma.");
  if (hatalar.length) return { hatalar };
  const is: IsOnerisi = { tur: tur!, boyut: boyut!, gerekce, taraflar, ...(kabul.length ? { kabul } : {}), ...(deneme && secenek.yalin ? { deneme_komutu: deneme } : {}) };
  const tutarlilik = isDenetle(is, secenek);
  return tutarlilik.length ? { hatalar: tutarlilik } : { is };
}

/** Aşama bu işte koşar mı? Koşulsuz aşama her zaman koşar. */
export function kosulTutar(k: Kosul | null, is: Pick<IsKaydi, "boyut" | "taraflar">): boolean {
  if (!k) return true;
  if (k.boyut && !k.boyut.includes(is.boyut)) return false;
  if (k.taraf && !k.taraf.some((t) => t in is.taraflar)) return false;
  return true;
}

/**
 * Aşamadaki öneri kartı yer tutucularını doldurur: {test_komutu}, {yazma_alani}, {test_alani}, {is_turu}, {kabul}; kalem dışındaki
 * {gelistirici} işin tarafından seçilir. yazabilir ve kilitle içinde alanlar liste olarak açılır. Aşamanın tarafı belliyse
 * (kalem adımı, {gelistirici} aşaması) yalnızca o tarafın alanları, değilse bütün tarafların alanları kullanılır.
 */
export function isUygula(a: Asama, is: IsKaydi): Asama {
  const taraflar = Object.keys(is.taraflar);
  let { ajan, taraf } = a;
  if (ajan === "{gelistirici}") {
    taraf = taraflar[0] ?? null;
    ajan = Object.entries(a.gelistiriciler).find(([, g]) => g.taraf === taraf)?.[0] ?? ajan;
  }
  const secili = taraf && is.taraflar[taraf] ? [is.taraflar[taraf]] : Object.values(is.taraflar);
  const tekil = (l: string[]) => [...new Set(l)];
  const yazma = tekil(secili.flatMap((t) => t.yazma_alani));
  const test = tekil(secili.map((t) => t.test_alani));
  const degerler: Record<string, string> = { test_komutu: is.test_komutu, yazma_alani: yazma.join(", "), test_alani: test.join(", "), is_turu: IS_TURLERI[is.tur],
    kabul: (is.kabul ?? []).map((k, i) => `${i + 1}. ${k}`).join("\n") };
  const yaz = (s: string) => s.replace(/\{([a-z_]+)\}/g, (m, ad: string) => degerler[ad] ?? m);
  const yollar = (l: string[]) => tekil(l.flatMap((y) =>
    y.includes("{yazma_alani}") ? yazma.map((v) => y.replace("{yazma_alani}", v)) : y.includes("{test_alani}") ? test.map((v) => y.replace("{test_alani}", v)) : [y]));
  return {
    ...a, ajan, taraf,
    gorev: yaz(a.gorev),
    yazabilir: yollar(a.yazabilir),
    kilitle: yollar(a.kilitle),
    dogrulama: a.dogrulama.filter((v) => a.kalem || !v.taraf || taraflar.includes(v.taraf))
      .map((v) => ({ ...v, komut: v.komut ? yaz(v.komut) : null, odak: yaz(v.odak) })),
  };
}

// ------------------------------ karar özeti ------------------------------
export const EN_AZ_OZET = 1;
export const EN_FAZLA_OZET = 8;
const OZET_TURLERI: Record<string, OzetMaddesi["tur"]> = { karar: "karar", varsayim: "varsayim", kapsam: "kapsam" };

/** ```kovan-ozet bloğunu okur ve denetler: aşamada karara bağlananlar, düz dille. */
export function ozetCikar(belge: string): { maddeler?: OzetMaddesi[]; hatalar?: string[] } {
  const govde = blokBul(belge, "kovan-ozet");
  if (govde === null) return { hatalar: ["Belgede ```kovan-ozet bloğu yok. Bu aşamada karara bağlananları belgenin sonunda bu blokta listele."] };
  const l = liste(govde, "kararlar");
  if (!l.liste) return { hatalar: [`kovan-ozet ${l.hata}. En az ${EN_AZ_OZET} madde olmalı.`] };
  const hatalar: string[] = [];
  if (l.liste.length > EN_FAZLA_OZET) hatalar.push(`En fazla ${EN_FAZLA_OZET} madde olabilir (${l.liste.length} var); en çok şeyi değiştiren kararları seç.`);
  const maddeler: OzetMaddesi[] = [];
  const basliklar = new Set<string>();
  l.liste.slice(0, EN_FAZLA_OZET).forEach((m, i) => {
    const baslik = metin(m?.baslik);
    const yer = baslik || `${i + 1}. madde`;
    if (!baslik) hatalar.push(`${yer}: baslik boş.`);
    else if (basliklar.has(sade(baslik))) hatalar.push(`${yer}: aynı başlık iki kez kullanılmış.`);
    basliklar.add(sade(baslik));
    const karar = metin(m?.karar);
    if (!karar) hatalar.push(`${yer}: karar boş; ne karara bağlandığını bir iki cümleyle yaz.`);
    const neden = metin(m?.neden);
    if (!neden) hatalar.push(`${yer}: neden boş; kararın dayanağını yaz.`);
    maddeler.push({ baslik, karar, neden, alternatif: metin(m?.alternatif), tur: OZET_TURLERI[duz(m?.tur)] ?? "karar" });
  });
  return hatalar.length ? { hatalar } : { maddeler };
}

const EFORLAR: Record<string, string> = { s: "S", k: "S", kucuk: "S", küçük: "S", m: "M", orta: "M", l: "L", b: "L", buyuk: "L", büyük: "L" };
const ONCELIKLER = new Set(["yuksek", "orta", "dusuk"]);

/** ```kovan-gelisim bloğunu okur ve denetler. */
export function gelisimCikar(belge: string): { oneriler?: GelisimOnerisi[]; hatalar?: string[] } {
  const govde = blokBul(belge, "kovan-gelisim");
  if (govde === null) return { hatalar: ["Belgede ```kovan-gelisim bloğu yok. Önerileri bu blokta listele."] };
  const l = liste(govde, "oneriler");
  if (!l.liste) return { hatalar: [`kovan-gelisim ${l.hata}. En az bir öneri olmalı.`] };
  const hatalar: string[] = [];
  if (l.liste.length > EN_FAZLA_ONERI) hatalar.push(`En fazla ${EN_FAZLA_ONERI} öneri olabilir (${l.liste.length} var); en değerlilerini seç.`);
  const oneriler: GelisimOnerisi[] = [];
  const idler = new Set<string>();
  l.liste.slice(0, EN_FAZLA_ONERI).forEach((o, i) => {
    const id = metin(o?.id).toUpperCase() || `G${i + 1}`;
    if (!/^G\d{1,2}$/.test(id)) hatalar.push(`${id}: id G1, G2 biçiminde olmalı.`);
    else if (idler.has(id)) hatalar.push(`${id}: aynı id iki kez kullanılmış.`);
    idler.add(id);
    const baslik = metin(o?.baslik);
    const aciklama = metin(o?.aciklama);
    if (!baslik || !aciklama) hatalar.push(`${id}: baslik ve aciklama zorunlu.`);
    const efor = EFORLAR[metin(o?.efor).toLowerCase()] ?? "M";
    const oncelik = metin(o?.oncelik).toLocaleLowerCase("tr").replace(/ü/g, "u").replace(/ş/g, "s");
    oneriler.push({ id, baslik, aciklama, deger: metin(o?.deger), efor, oncelik: ONCELIKLER.has(oncelik) ? oncelik : "orta" });
  });
  return hatalar.length ? { hatalar } : { oneriler };
}

export const EN_FAZLA_ADR = 12;
export const ADR_ALANLARI = ["calisma_bicimi", "veri", "performans", "hata", "guvenlik", "entegrasyon", "test", "diger"] as const;

const sade = (s: string) => s.toLocaleLowerCase("tr").replace(/\s+/g, " ").trim();

/** ```kovan-adr bloğunu okur ve denetler. zorunlu: bu alanlarda en az birer ADR olmalı (ör. replatformda calisma_bicimi). */
export function adrCikar(belge: string, secenek: { en_az?: number; zorunlu?: string[] } = {}): { adrler?: Adr[]; hatalar?: string[] } {
  const enAz = secenek.en_az ?? 1;
  const govde = blokBul(belge, "kovan-adr");
  if (govde === null) return { hatalar: ["Belgede ```kovan-adr bloğu yok. Önemli mimari kararları bu blokta ADR olarak yaz."] };
  const l = liste(govde, "adrler");
  if (!l.liste) return { hatalar: [`kovan-adr ${l.hata}. En az ${enAz} ADR olmalı.`] };
  const hatalar: string[] = [];
  if (l.liste.length < enAz) hatalar.push(`En az ${enAz} ADR olmalı (${l.liste.length} var).`);
  if (l.liste.length > EN_FAZLA_ADR) hatalar.push(`En fazla ${EN_FAZLA_ADR} ADR olabilir (${l.liste.length} var); küçük kararları teknik planda bırak.`);
  const adrler: Adr[] = [];
  const idler = new Set<string>();
  l.liste.slice(0, EN_FAZLA_ADR).forEach((a, i) => {
    const id = metin(a?.id).toUpperCase().replace(/^ADR-?0*(\d)/, "ADR-$1");
    const yer = id || `${i + 1}. ADR`;
    if (!/^ADR-\d{1,3}$/.test(id)) hatalar.push(`${yer}: id ADR-1, ADR-2 biçiminde olmalı.`);
    else if (idler.has(id)) hatalar.push(`${id}: aynı id iki kez kullanılmış.`);
    idler.add(id);
    const alan = metin(a?.alan).toLowerCase();
    if (!(ADR_ALANLARI as readonly string[]).includes(alan)) hatalar.push(`${yer}: alan şunlardan biri olmalı: ${ADR_ALANLARI.join(", ")} ('${alan || "-"}' yazılmış).`);
    for (const z of ["baslik", "baglam", "karar", "gerekce", "sonuclar"] as const) if (!metin(a?.[z])) hatalar.push(`${yer}: ${z} boş.`);
    const ham = Array.isArray(a?.secenekler) ? (a.secenekler as Record<string, unknown>[]) : [];
    const secenekler: AdrSecenegi[] = ham.map((s) => ({ ad: metin(s?.ad), arti: metin(s?.arti), eksi: metin(s?.eksi) }));
    if (secenekler.length < 2) hatalar.push(`${yer}: en az iki seçenek olmalı; her biri ad, arti, eksi ile.`);
    secenekler.forEach((s, j) => { if (!s.ad || !s.arti || !s.eksi) hatalar.push(`${yer}: ${j + 1}. seçenekte ad, arti ve eksi zorunlu.`); });
    const karar = metin(a?.karar);
    if (karar && secenekler.length >= 2 && !secenekler.some((s) => sade(s.ad) === sade(karar)))
      hatalar.push(`${yer}: karar ('${karar}') seçeneklerden birinin adıyla aynı olmalı.`);
    adrler.push({ id, baslik: metin(a?.baslik), alan, baglam: metin(a?.baglam), secenekler, karar, gerekce: metin(a?.gerekce),
      sonuclar: metin(a?.sonuclar), kurallar: dizi(a?.kurallar).map((x) => x.toUpperCase()) });
  });
  for (const z of secenek.zorunlu ?? []) {
    if (!adrler.some((a) => a.alan === z)) hatalar.push(`'${z}' alanında bir ADR yok; bu akışta zorunlu.`);
  }
  return hatalar.length ? { hatalar } : { adrler };
}

const dosyaAdi = (s: string) => s.toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s")
  .replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "karar";

/** ADR'nin kod/adr/ altındaki dosyası: ADR-001-calisma-bicimi.md */
export function adrDosyaAdi(a: Adr): string {
  return `ADR-${a.id.replace("ADR-", "").padStart(3, "0")}-${dosyaAdi(a.baslik)}.md`;
}

/** ADR'yi okunur Markdown'a çevirir (Nygard biçimi, seçeneklerle). */
export function adrMarkdown(a: Adr, tarih: string): string {
  const s = [`# ${a.id}: ${a.baslik}`, "", `- Durum: Kabul edildi (${tarih})`, `- Alan: ${a.alan}`];
  if (a.kurallar.length) s.push(`- İlgili: ${a.kurallar.join(", ")}`);
  s.push("", "## Bağlam", a.baglam, "", "## Seçenekler");
  for (const o of a.secenekler) s.push("", `### ${o.ad}${sade(o.ad) === sade(a.karar) ? " (seçildi)" : ""}`, `- Artı: ${o.arti}`, `- Eksi: ${o.eksi}`);
  s.push("", "## Karar", a.karar, "", "## Gerekçe", a.gerekce, "", "## Sonuçlar", a.sonuclar, "");
  return s.join("\n");
}

/** Belgedeki kimlikler: kurallar (E3), kabul (K2), hesaplar (H1), kalemler (P2), farklar ve şüpheler (FARK-1, ŞÜPHE-6), ADR'ler. */
const KIMLIK = /(?<![\p{L}\p{N}_-])(?:E|K|H|P|ADR-|FARK-|ŞÜPHE-)\d{1,3}(?![\p{N}])/gu;
export const kimlikler = (metin: string): Set<string> => new Set(metin.match(KIMLIK) ?? []);

/** Revizyonda yeni belge öncekinin tamamı olmalı: kimlik kaybı ya da yarıdan fazla kısalma, belgenin baştan ya da
 *  kısmen yazıldığını gösterir (önceki turların içeriği kaybolur). Bulgu, onay kuruluna gitmeden yazara döner. */
export function belgeButunlugu(onceki: string, yeni: string): { hatalar: string[]; ozet: string } {
  const eski = kimlikler(onceki);
  const simdi = kimlikler(yeni);
  const kayip = [...eski].filter((k) => !simdi.has(k));
  const hatalar: string[] = [];
  if (kayip.length) {
    hatalar.push(`Önceki sürümde olan ${kayip.length} kimlik bu sürümde yok: ${kayip.slice(0, 30).join(", ")}${kayip.length > 30 ? "..." : ""}. ` +
      "Belge önceki sürümün tamamı olmalı: onaylanmış bölümleri aynen koru, yalnızca istenenleri düzelt. Bir kuralı bilerek kaldırıyorsan kimliğini ve nedenini \"Kaldırılanlar\" bölümünde yaz.");
  }
  if (yeni.trim().length < onceki.trim().length * 0.5) {
    hatalar.push(`Belge önceki sürümün yarısından kısa (${yeni.trim().length.toLocaleString("tr-TR")} / ${onceki.trim().length.toLocaleString("tr-TR")} karakter); bölümler düşmüş görünüyor. Önceki sürümün tamamını temel al.`);
  }
  return { hatalar, ozet: `${simdi.size} kimlik korundu, ${yeni.trim().length.toLocaleString("tr-TR")} karakter` };
}
