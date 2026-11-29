# Abonelik faturalama (uydurma örnek proje)

Kovan'ın junior sınavındaki zor görevlerin taban projesi. Gerçek bir ürün değildir; müşteriler, planlar ve tutarlar
uydurmadır. Bağımlılığı yoktur; Node 20+ ile çalışır.

```
npm test                          # görünen testler
node src/calistir.mjs 2026-02     # dönemin faturaları (metin)
node src/calistir.mjs 2026-02 --csv
```

| Yol | Ne |
|---|---|
| `docs/kurallar.md` | İş kuralları (K1-K9) |
| `src/fatura.mjs` | Faturayı kurar: satırlar, indirim, KDV, toplam |
| `src/orantilama.mjs`, `src/takvim.mjs` | Dönem içinde başlayan ya da biten abonelikte gün hesabı |
| `src/kullanim.mjs` | Ek kullanıcı ve depolama aşımı |
| `src/indirim.mjs`, `src/kdv.mjs`, `src/para.mjs` | İndirim, KDV, yuvarlama ve tutar yazımı |
| `src/bicim.mjs`, `src/disaAktar.mjs` | Fatura metni ve muhasebe için CSV |
| `src/dogrulama.mjs`, `src/depo.mjs`, `src/planlar.mjs` | Girdi denetimi, veri dosyaları, plan kataloğu |
| `veri/` | Örnek müşteriler ve kullanım |

Örnek: M-104 müşterisinin 2026-02 faturası 286,00 TL'dir (19 aktif gün, 3 ek kullanıcı, 12 GB depolama aşımı,
%15 indirim, %20 KDV).
