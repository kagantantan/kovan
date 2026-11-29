// İndirim (K5): müşteriye en çok bir indirim; ara toplama uygulanır, ara toplamı aşamaz.
import { yuzde } from "./para.mjs";
import { donemOku, donemSirasi } from "./takvim.mjs";

/** İndirim bu dönemde uygulanır mı: son dönemi tanımlıysa o dönem dahil. */
export function indirimGecerli(indirim, donem) {
  if (!indirim) return false;
  if (!indirim.sonDonem) return true;
  return donemSirasi(donem) <= donemSirasi(donemOku(indirim.sonDonem));
}

/** İndirim tutarı (kuruş). İndirim yoksa 0. */
export function indirimTutari(araToplam, indirim) {
  if (!indirim) return 0;
  let tutar;
  switch (indirim.tur) {
    case "yuzde":
      tutar = yuzde(araToplam, indirim.oran);
      break;
    case "sabit":
      tutar = indirim.kurus;
      break;
    default:
      throw new RangeError(`Bilinmeyen indirim türü: ${indirim.tur}`);
  }
  return Math.min(tutar, araToplam);
}

/** Fatura metnindeki indirim satırının etiketi. */
export function indirimEtiketi(indirim) {
  return indirim.tur === "yuzde" ? `İndirim (%${indirim.oran})` : "İndirim (sabit)";
}
