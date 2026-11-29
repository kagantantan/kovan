# Günlük faiz formülü

Günlük faiz `gunluk_faiz` fonksiyonunda hesaplanıyor: bakiye x yıllık oran / 100 / gün esası, sonuç 2 haneye
yuvarlanıyor (KART_REESKONT_GUNSONU.pkb:13). Gün esası paket sabiti olarak 365 tanımlı
(KART_REESKONT_GUNSONU.pkb:5). Bakiye sıfır ya da negatifse fonksiyon 0 döner (KART_REESKONT_GUNSONU.pkb:10-12).

```kovan-cevap
gun_esasi: 365
yuvarlama_hane: 2
```
