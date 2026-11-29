// Dışa aktarım (K9): muhasebe sistemine giden, makinenin okuduğu CSV.
import { paraYaz } from "./para.mjs";

export const CSV_BASLIK = "musteri;donem;matrah;kdv;toplam";

export function csvSatiri(fatura) {
  return [fatura.musteri, fatura.donem, paraYaz(fatura.matrah), paraYaz(fatura.kdv), paraYaz(fatura.toplam)].join(";");
}

/** Dönemin faturaları tek CSV metni olarak; fatura kesilmeyen müşteriler (null) atlanır. */
export function csv(faturalar) {
  return [CSV_BASLIK, ...faturalar.filter(Boolean).map(csvSatiri)].join("\n") + "\n";
}
