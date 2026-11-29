# M-104, 2026-02 faturası

Kayıt: Ekip planı, 8 kullanıcı, başlangıç 2026-02-10, %15 indirim, son dönem 2026-06 (veri/musteriler.json:5).
Dönemin kullanımı: 61,3 GB depolama (veri/kullanim.json:3). Ekip planı: aylık 249,00 TL, 5 kullanıcı ve 50 GB dahil,
ek kullanıcı 40,00 TL, GB başına 2,50 TL (src/planlar.mjs:5).

| Adım | Hesap | Sonuç | Atıf |
|---|---|---|---|
| Aktif gün | Şubat 2026 28 gün; başlangıç günü dahil, 10..28 | 19 | src/takvim.mjs:46-48, src/orantilama.mjs:6-9 |
| Plan ücreti | 24900 x 19 / 28 = 16896,43; yarım yukarı | 168,96 | src/orantilama.mjs:13-17, src/para.mjs:8-12 |
| Ek kullanıcı | 8 - 5 = 3 kullanıcı; 3 x 4000 = 12000; 12000 x 19 / 28 = 8142,86 | 81,43 | src/kullanim.mjs:6-15 |
| Depolama aşımı | 61,3 - 50 = 11,3 GB, başlanmış GB: 12; 12 x 250; orantılanmaz | 30,00 | src/kullanim.mjs:18-21 |
| Ara toplam | 16896 + 8143 + 3000 | 280,39 | src/fatura.mjs:28 |
| İndirim | %15, dönem 2026-06'dan önce: geçerli; 28039 x 15 / 100 = 4205,85 | 42,06 | src/indirim.mjs:6-9, src/indirim.mjs:13-26 |
| Matrah | 28039 - 4206 | 238,33 | src/fatura.mjs:31 |
| KDV | oran %20; 23833 x 20 / 100 = 4766,6 | 47,67 | src/kdv.mjs:4-7 |
| Toplam | 23833 + 4767 | 286,00 | src/fatura.mjs:34-43 |

## Belge ile kod ayrışan yerler

- **K4:** belge depolama aşımının da orantılandığını söylüyor (docs/kurallar.md:19-20); kod orantılamıyor, aşan GB
  sayısını ücretle çarpıp döndürüyor (src/kullanim.mjs:18-21). Kod esas alındı: 30,00 TL.
- **K6:** belge KDV oranını yüzde 18 yazıyor (docs/kurallar.md:28-29); kodda oran 20 (src/kdv.mjs:4). Kod esas alındı.

```kovan-cevap
aktif_gun: 19
plan_ucreti: 168,96
ek_kullanici: 81,43
depolama: 30,00
ara_toplam: 280,39
indirim: 42,06
kdv_orani: 20
kdv: 47,67
toplam: 286,00
ayrisan_kurallar: K4, K6
```
