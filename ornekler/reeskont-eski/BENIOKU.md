# Örnek eski sistem: kart reeskont gün sonu (kurgusal)

Küçük, **kurgusal** bir eski sistem: PL/SQL ile yazılmış bir gün sonu işi. Gerçek bir kurumun kodu ya da verisi değildir.
Junior sınavının koda atıflı soru görevleri bu örnek üzerindedir (`sinav/BENIOKU.md`); PL/SQL işleri için de örnek olacak.

| Dosya | Ne |
|---|---|
| `KART_REESKONT_GUNSONU.pkb` | PL/SQL paket gövdesi: faiz işleyen kart bakiyeleri için günlük faiz tahakkuku, özet bakiye ve muhasebe fişi |
| `analiz.docx` | Eski sistemin analiz dokümanı (Word). Kovan bunu HTML'e çevirip ajanlara okutur |
| `ornek-veri/girdi.csv`, `ornek-veri/beklenen.csv` | Eski sistemin örnek girdisi ve çıktısı: yeniden yazılan kodun eskiyle aynı sonucu verdiği bunlarla sınanır |

Bilerek bırakılmış üç iz var; kodu okuyan bir analistin bulması beklenir (sınavın soruları bunları sorar, bu yüzden
sınav görevlerinde bu dosya projeden çıkarılır):

1. **Doküman ile kod farkı:** doküman gün esasını 360 diyor, kod 365 kullanıyor.
2. **Yeniden çalıştırma:** aynı tarih iki kez çalışırsa hareketler ve fiş iki kez yazılır.
3. **Sabit değer:** muhasebe hesabı kodun içinde sabit.

Otomatik replatform akışı Kovan'dan kaldırıldı. Bu sistemi anlamak ya da yeniden yazmak, **Proje ile çalış** başlangıcında bu klasörü verip istenen işlerdir.
