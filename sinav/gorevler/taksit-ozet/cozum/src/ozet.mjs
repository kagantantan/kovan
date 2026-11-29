// Taksit özeti: planın kısa dökümü.
import { taksitPlani } from "./taksit.mjs";

/**
 * @param {number} toplamKurus toplam tutar, kuruş
 * @param {number} adet taksit sayısı
 * @returns {{ adet: number, taksit: number, sonTaksit: number, toplam: number }}
 */
export function taksitOzeti(toplamKurus, adet) {
  const plan = taksitPlani(toplamKurus, adet);
  return { adet, taksit: plan[0], sonTaksit: plan[plan.length - 1], toplam: plan.reduce((a, b) => a + b, 0) };
}
