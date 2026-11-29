// Ek kullanım ücretleri: plana dahil olanı aşan kullanıcı (K3) ve depolama (K4).
import { orantili } from "./orantilama.mjs";
import { planBul } from "./planlar.mjs";

/** Plana dahil olanı aşan kullanıcı sayısı. */
export function ekKullaniciSayisi(abonelik) {
  return Math.max(0, abonelik.kullanici - planBul(abonelik.plan).dahilKullanici);
}

/** Ek kullanıcı ücreti: toplam, plan ücretiyle aynı gün oranıyla orantılanır (K3). */
export function ekKullaniciUcreti(abonelik, donem) {
  const ek = ekKullaniciSayisi(abonelik);
  if (ek === 0) return 0;
  return orantili(ek * planBul(abonelik.plan).ekKullaniciKurus, abonelik, donem);
}

/** Depolama aşımı: dahil GB'ı aşan her başlanmış GB ücretlidir; orantılanmaz (K4). */
export function depolamaUcreti(abonelik, kullanilanGb) {
  const plan = planBul(abonelik.plan);
  const asimGb = Math.ceil(Math.max(0, kullanilanGb - plan.dahilGb));
  return asimGb * plan.gbKurus;
}
