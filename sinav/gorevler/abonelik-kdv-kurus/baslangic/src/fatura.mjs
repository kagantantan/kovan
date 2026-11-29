// Fatura: müşterinin bir dönemdeki satırları, indirimi, KDV'si ve toplamı (K2-K7).
import { musteriDenetle } from "./dogrulama.mjs";
import { indirimEtiketi, indirimGecerli, indirimTutari } from "./indirim.mjs";
import { kdvHesapla } from "./kdv.mjs";
import { depolamaUcreti, ekKullaniciSayisi, ekKullaniciUcreti } from "./kullanim.mjs";
import { aktifGun, orantili } from "./orantilama.mjs";
import { planBul } from "./planlar.mjs";
import { donemYaz } from "./takvim.mjs";

/**
 * @param {object} musteri { id, abonelik: { plan, kullanici, baslangic, bitis? }, indirim? }
 * @param {{yil: number, ay: number}} donem
 * @param {{depolamaGb?: number}} kullanim dönemin kullanımı
 * @returns fatura ya da null (dönemde aktif gün yoksa fatura kesilmez)
 */
export function faturaOlustur(musteri, donem, kullanim = {}) {
  musteriDenetle(musteri);
  const abonelik = musteri.abonelik;
  if (aktifGun(abonelik, donem) === 0) return null;

  const plan = planBul(abonelik.plan);
  const satirlar = [{ aciklama: `${plan.ad} planı`, tutarKurus: orantili(plan.aylikKurus, abonelik, donem) }];
  const ekKullanici = ekKullaniciUcreti(abonelik, donem);
  if (ekKullanici > 0) satirlar.push({ aciklama: `Ek kullanıcı (${ekKullaniciSayisi(abonelik)})`, tutarKurus: ekKullanici });
  const depolama = depolamaUcreti(abonelik, kullanim.depolamaGb ?? 0);
  if (depolama > 0) satirlar.push({ aciklama: "Depolama aşımı", tutarKurus: depolama });

  const araToplam = satirlar.reduce((toplam, satir) => toplam + satir.tutarKurus, 0);
  const indirim = indirimGecerli(musteri.indirim, donem) ? musteri.indirim : null;
  const indirimKurus = indirimTutari(araToplam, indirim);
  const matrah = araToplam - indirimKurus;
  // KDV her satır için hesaplanır; indirimin KDV'si düşülür
  const kdv = satirlar.reduce((toplam, satir) => toplam + kdvHesapla(satir.tutarKurus), 0) - kdvHesapla(indirimKurus);

  return {
    musteri: musteri.id,
    donem: donemYaz(donem),
    satirlar,
    araToplam,
    indirim: indirim ? { etiket: indirimEtiketi(indirim), tutarKurus: indirimKurus } : null,
    matrah,
    kdv,
    toplam: matrah + kdv,
  };
}
