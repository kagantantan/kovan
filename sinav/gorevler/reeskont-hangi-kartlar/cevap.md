# Hareket yazılan kartlar

Prosedür `kart_bakiye` tablosundan durumu 'A' ve `faiz_isler` değeri 'E' olan kartları kart numarası sırasıyla
okuyor (KART_REESKONT_GUNSONU.pkb:20-24). Her kart için günlük faiz hesaplanıyor ve yalnızca faiz sıfırdan büyükse
`reeskont_hareket` tablosuna satır yazılıyor (KART_REESKONT_GUNSONU.pkb:25-30). Bakiye sıfır ya da negatifse
`gunluk_faiz` 0 döndürdüğü için (KART_REESKONT_GUNSONU.pkb:10-12) bu kartlara hareket yazılmıyor.

```kovan-cevap
durum: A
faiz_isler: E
sifir_ya_da_negatif_bakiyede_hareket: yazilmaz
```
