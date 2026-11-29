// Veri dosyaları: müşteriler ve dönem kullanımı (veri/ altında JSON).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const VERI = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "veri");
const oku = (ad) => JSON.parse(fs.readFileSync(path.join(VERI, ad), "utf8"));

export function musteriler() {
  return oku("musteriler.json");
}

export function musteriBul(id) {
  const musteri = musteriler().find((m) => m.id === id);
  if (!musteri) throw new RangeError(`Böyle bir müşteri yok: ${id}`);
  return musteri;
}

/** Müşterinin dönemdeki kullanımı; kayıt yoksa boş nesne. donemMetni: "YYYY-AA". */
export function kullanimBul(id, donemMetni) {
  return oku("kullanim.json")[donemMetni]?.[id] ?? {};
}
