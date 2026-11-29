# İş kuralları

Bu belge faturalamanın kurallarını tanımlar. Kod bu kurallara uymak zorundadır; ayrışma varsa hata koddadır.

## K1 Para
Bütün tutarlar kuruş cinsinden tam sayıdır. Yuvarlama yalnızca aşağıda belirtilen yerlerde yapılır ve her zaman
yarım yukarıdır (0,5 kuruş 1 kuruşa yuvarlanır).

## K2 Dönem ve orantılama
Fatura dönemi takvim ayıdır. Abonelik dönem içinde başlıyor ya da bitiyorsa plan ücreti orantılanır:
aylık ücret x aktif gün sayısı / aydaki gün sayısı, sonuç yuvarlanır. Başlangıç günü ve bitiş günü aktif gündür
(ikisi de dahildir). Dönemde hiç aktif gün yoksa fatura kesilmez.

## K3 Ek kullanıcı
Plana dahil kullanıcı sayısını aşan her kullanıcı için ek ücret alınır. Ek kullanıcı ücretinin toplamı, plan
ücretiyle aynı gün oranıyla orantılanır ve yuvarlanır.

## K4 Depolama aşımı
Plana dahil depolamayı aşan her başlanmış GB için ücret alınır (0,2 GB aşım 1 GB sayılır). Depolama aşımı
orantılanmaz.

## K5 İndirim
Müşteriye en çok bir indirim tanımlanır: yüzde (oran), sabit (kuruş) ya da kademeli. İndirim ara toplama (plan, ek
kullanıcı ve depolama satırlarının toplamı) uygulanır; yüzde indirim yuvarlanır. Kademeli indirimde ara toplamın
ulaştığı (ara toplam eşiğe eşit ya da ondan büyük) en yüksek eşiğin oranı uygulanır; hiçbir eşiğe ulaşılmıyorsa indirim
yoktur ve faturada indirim satırı çıkmaz. Eşikler kesin artan sırada tanımlanır. İndirim ara toplamı aşamaz. İndirimin son
dönemi tanımlıysa o dönem dahil uygulanır, sonraki dönemlerde uygulanmaz.

## K6 KDV
Matrah, ara toplamdan indirim düşülerek bulunur. KDV matrah üzerinden bir kez hesaplanır (satır satır değil) ve
yuvarlanır. Oran yüzde 20'dir.

## K7 Toplam
Toplam, matrah ile KDV'nin toplamıdır.

## K8 Fatura metni
Fatura metni müşteriye gider: satırlar, ara toplam, varsa indirim, KDV ve toplam. Tutarlar `1234.56 TL` biçiminde
yazılır; indirim eksi işaretiyle gösterilir.

## K9 Dışa aktarım (CSV)
CSV dosyası muhasebe sistemine gider ve makine tarafından okunur. Başlık `musteri;donem;matrah;kdv;toplam`.
Tutarlar nokta ondalıklı, binlik ayraçsız ve para birimsiz yazılır (`1234.56`). Bu biçim değişmez.
