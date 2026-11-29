# Muhasebe fişinin hesabı

Fiş `muhasebe_fis` tablosuna `c_reeskont_hes` sabitindeki hesapla yazılıyor (KART_REESKONT_GUNSONU.pkb:38-39). Bu sabit
paket gövdesinde '18100' olarak tanımlı; parametre ya da tablodan okunmuyor (KART_REESKONT_GUNSONU.pkb:6). Fişin tutarı,
döngüde yazılan hareketlerin toplamı olan `v_toplam` (KART_REESKONT_GUNSONU.pkb:29).

```kovan-cevap
hesap: 18100
hesap_kaynagi: sabit
```
