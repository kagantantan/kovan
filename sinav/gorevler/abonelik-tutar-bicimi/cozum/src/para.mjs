// Para: bütün tutarlar kuruş cinsinden tam sayıdır (K1). Kayan nokta hatası olmasın diye bölme tam sayı aritmetiğiyle yapılır.

/**
 * pay / payda bölümünü tam sayıya yuvarlar: yarım yukarı (K1).
 * @param {number} pay negatif olmayan tam sayı
 * @param {number} payda pozitif tam sayı
 */
export function bolYuvarla(pay, payda) {
  if (!Number.isInteger(pay) || pay < 0) throw new RangeError("Pay negatif olmayan bir tam sayı olmalı");
  if (!Number.isInteger(payda) || payda <= 0) throw new RangeError("Payda pozitif bir tam sayı olmalı");
  return Math.floor((2 * pay + payda) / (2 * payda));
}

/** Tutarın yüzdesi, kuruşa yuvarlanmış. oran: 0-100 arası tam sayı. */
export function yuzde(kurus, oran) {
  if (!Number.isInteger(oran) || oran < 0 || oran > 100) throw new RangeError("Oran 0 ile 100 arasında tam sayı olmalı");
  return bolYuvarla(kurus * oran, 100);
}

/**
 * Kuruşu "1234.56" biçiminde yazar: nokta ondalıklı, binlik ayraçsız, para birimsiz.
 * CSV dışa aktarımı (K9) bu işlevi kullanır; biçimi değişmez.
 */
export function paraYaz(kurus) {
  if (!Number.isInteger(kurus)) throw new TypeError("Tutar tam sayı (kuruş) olmalı");
  const isaret = kurus < 0 ? "-" : "";
  const mutlak = Math.abs(kurus);
  return `${isaret}${Math.floor(mutlak / 100)}.${String(mutlak % 100).padStart(2, "0")}`;
}

/** Kuruşu Türkçe biçimde yazar: "1.234,56" (binlik ayraç nokta, ondalık virgül). Fatura metni (K8) bunu kullanır. */
export function paraYazTr(kurus) {
  if (!Number.isInteger(kurus)) throw new TypeError("Tutar tam sayı (kuruş) olmalı");
  const isaret = kurus < 0 ? "-" : "";
  const mutlak = Math.abs(kurus);
  const lira = String(Math.floor(mutlak / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${isaret}${lira},${String(mutlak % 100).padStart(2, "0")}`;
}
