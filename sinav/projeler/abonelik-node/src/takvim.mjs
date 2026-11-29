// Takvim: tarihler "YYYY-AA-GG", dönemler "YYYY-AA" metnidir. Saat dilimi hesabı yoktur; yalnızca takvim günü.

const TARIH = /^(\d{4})-(\d{2})-(\d{2})$/;
const DONEM = /^(\d{4})-(\d{2})$/;

/** Ayın gün sayısı (artık yıl dahil). ay: 1-12. */
export function aydakiGun(yil, ay) {
  return new Date(Date.UTC(yil, ay, 0)).getUTCDate();
}

/** "2026-02-10" -> { yil: 2026, ay: 2, gun: 10 }. Takvimde olmayan tarih reddedilir. */
export function tarihOku(metin) {
  const m = TARIH.exec(String(metin ?? ""));
  if (!m) throw new RangeError(`Geçersiz tarih: ${metin}`);
  const [yil, ay, gun] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (ay < 1 || ay > 12 || gun < 1 || gun > aydakiGun(yil, ay)) throw new RangeError(`Geçersiz tarih: ${metin}`);
  return { yil, ay, gun };
}

/** "2026-02" -> { yil: 2026, ay: 2 } */
export function donemOku(metin) {
  const m = DONEM.exec(String(metin ?? ""));
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw new RangeError(`Geçersiz dönem: ${metin}`);
  return { yil: Number(m[1]), ay: Number(m[2]) };
}

export function donemYaz(donem) {
  return `${donem.yil}-${String(donem.ay).padStart(2, "0")}`;
}

/** Dönemleri sıralamak için tek sayı. */
export function donemSirasi(donem) {
  return donem.yil * 12 + donem.ay;
}

/**
 * Aboneliğin dönem içinde aktif olduğu gün aralığı: { ilk, son } (ayın günleri; ikisi de aktif gündür).
 * Abonelik dönemde hiç aktif değilse null. bitis yoksa abonelik sürüyordur.
 */
export function aktifAralik(baslangic, bitis, donem) {
  const b = tarihOku(baslangic);
  const s = bitis ? tarihOku(bitis) : null;
  const sira = donemSirasi(donem);
  if (donemSirasi(b) > sira) return null;                 // henüz başlamamış
  if (s && donemSirasi(s) < sira) return null;            // daha önce bitmiş
  const ilk = donemSirasi(b) === sira ? b.gun : 1;
  const son = s && donemSirasi(s) === sira ? s.gun : aydakiGun(donem.yil, donem.ay);
  return { ilk, son };
}
