# Örnek veriden beklenen hareketler

Kural: günlük faiz = bakiye x yıllık oran / 100 / 365, 2 haneye yuvarlanır; bakiye sıfır ya da negatifse 0
(KART_REESKONT_GUNSONU.pkb:8-14). Yalnızca durumu 'A' ve faiz_isler değeri 'E' olan kartlar okunur ve faiz sıfırdan
büyükse hareket yazılır (KART_REESKONT_GUNSONU.pkb:20-30).

| Kart | Sonuç | Neden |
|---|---|---|
| K0001 | 9,86 | 10000,00 x 36 / 100 / 365 (ornek-veri/girdi.csv:2) |
| K0002 | 3,29 | 2500,50 x 48 / 100 / 365 (ornek-veri/girdi.csv:3) |
| K0003 | hareket yok | bakiye negatif (ornek-veri/girdi.csv:4) |
| K0004 | hareket yok | bakiye sıfır (ornek-veri/girdi.csv:5) |
| K0005 | 102,74 | 125000,00 x 30 / 100 / 365 (ornek-veri/girdi.csv:6) |
| K0006 | hareket yok | durum K (ornek-veri/girdi.csv:7) |
| K0007 | hareket yok | faiz_isler H (ornek-veri/girdi.csv:8) |

```kovan-cevap
hareket_sayisi: 3
K0001: 9,86
K0002: 3,29
K0005: 102,74
toplam: 115,89
```
