// Orantılama (K2): abonelik dönem içinde başlıyor ya da bitiyorsa ücret aktif gün oranında alınır.
import { bolYuvarla } from "./para.mjs";
import { aktifAralik, aydakiGun } from "./takvim.mjs";

/** Aboneliğin dönemdeki aktif gün sayısı. Dönem içinde başladıysa başlangıç gününden sonraki günler sayılır. */
export function aktifGun(abonelik, donem) {
  const aralik = aktifAralik(abonelik.baslangic, abonelik.bitis ?? null, donem);
  if (!aralik) return 0;
  const onceki = aralik.ilk > 1 ? aralik.ilk : 0;
  return aralik.son - onceki;
}

/** Aylık tutarın dönemdeki aktif güne düşen payı, kuruşa yuvarlanmış. Tam ayda tutarın kendisi. */
export function orantili(aylikKurus, abonelik, donem) {
  const gun = aktifGun(abonelik, donem);
  const toplamGun = aydakiGun(donem.yil, donem.ay);
  if (gun === toplamGun) return aylikKurus;
  return bolYuvarla(aylikKurus * gun, toplamGun);
}
