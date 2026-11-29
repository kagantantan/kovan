# Yeniden çalıştırma

`calistir` prosedüründe verilen tarihin daha önce işlenip işlenmediğine bakan bir denetim yok: döngü doğrudan
başlıyor (KART_REESKONT_GUNSONU.pkb:16-20). Bu yüzden aynı tarih ikinci kez çalışırsa hareketler yeniden eklenir
(KART_REESKONT_GUNSONU.pkb:27-28), özet bakiye bir kez daha artar (KART_REESKONT_GUNSONU.pkb:33-36) ve muhasebe fişi
ikinci kez yazılır (KART_REESKONT_GUNSONU.pkb:38-39).

```kovan-cevap
mukerrer_denetimi: yok
ikinci_calistirmada_hareket: yazilir
ikinci_calistirmada_fis: yazilir
```
