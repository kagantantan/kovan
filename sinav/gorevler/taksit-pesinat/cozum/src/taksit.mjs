// Taksit planı: tutarlar kuruş cinsinden tam sayıdır (kayan nokta hatası olmasın diye).

/**
 * Peşinat düşüldükten sonra kalan tutarı taksitlere böler; bölümden kalan kuruş son taksite eklenir.
 * @param {number} toplamKurus toplam tutar, kuruş
 * @param {number} adet taksit sayısı (1-36)
 * @param {number} [pesinatKurus] peşinat, kuruş (0 ile toplamdan küçük)
 * @returns {number[]} taksit tutarları, kuruş (peşinat hariç)
 */
export function taksitPlani(toplamKurus, adet, pesinatKurus = 0) {
  if (!Number.isInteger(toplamKurus) || toplamKurus <= 0) throw new RangeError("Tutar pozitif bir tam sayı (kuruş) olmalı");
  if (!Number.isInteger(adet) || adet < 1 || adet > 36) throw new RangeError("Taksit sayısı 1 ile 36 arasında olmalı");
  if (!Number.isInteger(pesinatKurus) || pesinatKurus < 0 || pesinatKurus >= toplamKurus) throw new RangeError("Peşinat 0 ile toplam tutar arasında bir tam sayı (kuruş) olmalı");
  const kalanTutar = toplamKurus - pesinatKurus;
  const taksit = Math.floor(kalanTutar / adet);
  const kalan = kalanTutar - taksit * adet;
  return Array.from({ length: adet }, (_, i) => (i === adet - 1 ? taksit + kalan : taksit));
}
