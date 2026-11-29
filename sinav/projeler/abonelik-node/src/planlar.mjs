// Plan kataloğu. Tutarlar kuruş.

export const PLANLAR = {
  temel: { ad: "Temel", aylikKurus: 9900, dahilKullanici: 3, ekKullaniciKurus: 1500, dahilGb: 10, gbKurus: 300 },
  ekip: { ad: "Ekip", aylikKurus: 24900, dahilKullanici: 5, ekKullaniciKurus: 4000, dahilGb: 50, gbKurus: 250 },
  kurumsal: { ad: "Kurumsal", aylikKurus: 89900, dahilKullanici: 25, ekKullaniciKurus: 3000, dahilGb: 500, gbKurus: 150 },
};

export function planBul(kod) {
  const plan = PLANLAR[kod];
  if (!plan) throw new RangeError(`Bilinmeyen plan: ${kod}`);
  return plan;
}
