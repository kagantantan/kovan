// Fatura metni (K8): müşteriye giden, insanın okuduğu çıktı.
import { KDV_ORANI } from "./kdv.mjs";
import { paraYazTr } from "./para.mjs";

const tl = (kurus) => `${paraYazTr(kurus)} TL`;

export function faturaMetni(fatura) {
  const satirlar = [`Fatura: ${fatura.musteri} · ${fatura.donem}`];
  for (const satir of fatura.satirlar) satirlar.push(`  ${satir.aciklama}: ${tl(satir.tutarKurus)}`);
  satirlar.push(`Ara toplam: ${tl(fatura.araToplam)}`);
  if (fatura.indirim) satirlar.push(`${fatura.indirim.etiket}: ${tl(-fatura.indirim.tutarKurus)}`);
  satirlar.push(`KDV (%${KDV_ORANI}): ${tl(fatura.kdv)}`);
  satirlar.push(`Toplam: ${tl(fatura.toplam)}`);
  return satirlar.join("\n");
}
