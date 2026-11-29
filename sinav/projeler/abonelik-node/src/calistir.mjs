// Komut satırı: node src/calistir.mjs <YYYY-AA> [--csv]
import { faturaMetni } from "./bicim.mjs";
import { kullanimBul, musteriler } from "./depo.mjs";
import { csv } from "./disaAktar.mjs";
import { faturaOlustur } from "./fatura.mjs";
import { donemOku } from "./takvim.mjs";

/** Dönemin bütün faturaları (fatura kesilmeyen müşteriler listede yer almaz). */
export function donemFaturalari(donemMetni) {
  const donem = donemOku(donemMetni);
  return musteriler().map((m) => faturaOlustur(m, donem, kullanimBul(m.id, donemMetni))).filter(Boolean);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [donemMetni, secenek] = process.argv.slice(2);
  if (!donemMetni) {
    console.error("Kullanım: node src/calistir.mjs <YYYY-AA> [--csv]");
    process.exit(2);
  }
  const faturalar = donemFaturalari(donemMetni);
  process.stdout.write(secenek === "--csv" ? csv(faturalar) : faturalar.map(faturaMetni).join("\n\n") + "\n");
}
