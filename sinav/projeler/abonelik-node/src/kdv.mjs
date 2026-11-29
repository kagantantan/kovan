// KDV (K6): matrah üzerinden bir kez hesaplanır.
import { yuzde } from "./para.mjs";

export const KDV_ORANI = 20;

export function kdvHesapla(matrah) {
  return yuzde(matrah, KDV_ORANI);
}
