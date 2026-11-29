// İndirim (K5): müşteriye en çok bir indirim; ara toplama uygulanır, ara toplamı aşamaz.
import { yuzde } from "./para.mjs";
import { donemOku, donemSirasi } from "./takvim.mjs";

/** İndirim bu dönemde uygulanır mı: son dönemi tanımlıysa o dönem dahil. */
export function indirimGecerli(indirim, donem) {
  if (!indirim) return false;
  if (!indirim.sonDonem) return true;
  return donemSirasi(donem) <= donemSirasi(donemOku(indirim.sonDonem));
}

/** Kademeli indirimde ara toplamın ulaştığı en yüksek eşiğin oranı; hiçbir eşiğe ulaşmıyorsa 0. */
export function kademeOrani(araToplam, indirim) {
  let oran = 0;
  for (const kademe of indirim.kademeler) if (araToplam >= kademe.esikKurus) oran = kademe.oran;
  return oran;
}

/** İndirim bu ara toplamda bir tutar doğurur mu: kademeli indirim hiçbir eşiğe ulaşmıyorsa indirim yoktur. */
export function indirimUygulanir(araToplam, indirim) {
  if (!indirim) return false;
  return indirim.tur !== "kademeli" || kademeOrani(araToplam, indirim) > 0;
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
    case "kademeli":
      tutar = yuzde(araToplam, kademeOrani(araToplam, indirim));
      break;
    default:
      throw new RangeError(`Bilinmeyen indirim türü: ${indirim.tur}`);
  }
  return Math.min(tutar, araToplam);
}

/** Fatura metnindeki indirim satırının etiketi. Kademeli indirimde uygulanan oran ara toplama bağlıdır. */
export function indirimEtiketi(indirim, araToplam) {
  if (indirim.tur === "kademeli") return `İndirim (kademeli %${kademeOrani(araToplam, indirim)})`;
  return indirim.tur === "yuzde" ? `İndirim (%${indirim.oran})` : "İndirim (sabit)";
}
