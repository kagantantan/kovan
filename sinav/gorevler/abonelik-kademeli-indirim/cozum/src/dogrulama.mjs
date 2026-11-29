// Girdi denetimi: müşteri ve abonelik kaydı faturaya girmeden önce denetlenir.
import { planBul } from "./planlar.mjs";
import { donemOku, tarihOku } from "./takvim.mjs";

export function indirimDenetle(musteriId, indirim) {
  if (indirim.tur === "yuzde") {
    if (!Number.isInteger(indirim.oran) || indirim.oran < 1 || indirim.oran > 100) {
      throw new RangeError(`${musteriId}: indirim oranı 1 ile 100 arasında tam sayı olmalı`);
    }
  } else if (indirim.tur === "sabit") {
    if (!Number.isInteger(indirim.kurus) || indirim.kurus <= 0) throw new RangeError(`${musteriId}: sabit indirim pozitif kuruş olmalı`);
  } else if (indirim.tur === "kademeli") {
    const kademeler = indirim.kademeler;
    if (!Array.isArray(kademeler) || kademeler.length === 0) throw new RangeError(`${musteriId}: kademeli indirimde en az bir kademe olmalı`);
    let oncekiEsik = 0;
    for (const kademe of kademeler) {
      if (!Number.isInteger(kademe?.esikKurus) || kademe.esikKurus <= 0) throw new RangeError(`${musteriId}: kademe eşiği pozitif kuruş olmalı`);
      if (!Number.isInteger(kademe.oran) || kademe.oran < 1 || kademe.oran > 100) throw new RangeError(`${musteriId}: kademe oranı 1 ile 100 arasında tam sayı olmalı`);
      if (kademe.esikKurus <= oncekiEsik) throw new RangeError(`${musteriId}: kademe eşikleri kesin artan sırada olmalı`);
      oncekiEsik = kademe.esikKurus;
    }
  } else {
    throw new RangeError(`${musteriId}: bilinmeyen indirim türü '${indirim.tur}'`);
  }
  if (indirim.sonDonem !== undefined) donemOku(indirim.sonDonem);
}

export function musteriDenetle(musteri) {
  if (!musteri || typeof musteri.id !== "string" || !musteri.id) throw new TypeError("Müşteri kimliği zorunlu");
  const abonelik = musteri.abonelik;
  if (!abonelik) throw new TypeError(`${musteri.id}: abonelik zorunlu`);
  planBul(abonelik.plan);
  if (!Number.isInteger(abonelik.kullanici) || abonelik.kullanici < 1) throw new RangeError(`${musteri.id}: kullanıcı sayısı en az 1 olmalı`);
  tarihOku(abonelik.baslangic);
  if (abonelik.bitis) {
    tarihOku(abonelik.bitis);
    if (abonelik.bitis < abonelik.baslangic) throw new RangeError(`${musteri.id}: bitiş başlangıçtan önce olamaz`);
  }
  if (musteri.indirim) indirimDenetle(musteri.id, musteri.indirim);
}
