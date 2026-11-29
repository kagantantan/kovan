// Türkçe biçimli tutar ile kuruş (tam sayı) arasında çeviri.

const TUTAR = /^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/;

/** "1.234,56" -> 123456. Geçersiz girdide RangeError. */
export function kurusaCevir(metin) {
  if (typeof metin !== "string" || !TUTAR.test(metin)) throw new RangeError("Geçersiz tutar");
  const [tam, ondalik = ""] = metin.split(",");
  return Number(tam.replaceAll(".", "")) * 100 + Number(ondalik.padEnd(2, "0"));
}

/** 123456 -> "1.234,56". Negatif ya da tam sayı olmayan kuruşta RangeError. */
export function metneCevir(kurus) {
  if (!Number.isInteger(kurus) || kurus < 0) throw new RangeError("Kuruş negatif olmayan bir tam sayı olmalı");
  const tam = String(Math.floor(kurus / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${tam},${String(kurus % 100).padStart(2, "0")}`;
}
