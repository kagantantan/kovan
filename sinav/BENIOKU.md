# Junior sınavı

Kovan'ın, kıdemlinin junior'a vereceği işleri **ne kadar tutarlı** bitirdiğini ölçen görev seti. Kovan'da yapılan her
değişikliğin (yeni akış, yeni model, yeni kural) işe yarayıp yaramadığı bu sınavla, önce ve sonra ölçülerek anlaşılır.

Sınav model koşturmadan kurulur ve kendi kendini sınar. Gerçek modelle koşmak ayrı bir karardır: token ya da saat harcar.

## Büyük resim

Gerçek kullanımda işi kıdemli verir ve sonucu kıdemli inceler. Sınavda ikisinin yerine kod geçer: işi **görev** verir,
kıdemlinin yerinde **vekil kıdemli** durur, sonucu **hakem** inceler. Ortadaki Kovan aynı Kovan'dır.

```
        GERÇEK KULLANIM                                SINAV

        kıdemli (sen)                           görev (istek + başlangıç projesi)
             │ iş                                      │
             ▼                                         ▼
       ┌───────────┐   sorular, kapılar          ┌───────────┐   sorular, kapılar
       │   Kovan   │ ◀───────────────▶ sen       │   Kovan   │ ◀───────────────▶ vekil kıdemli
       └───────────┘                             └───────────┘                   (önerileni seçer,
             │ yama                                    │ sonuç                    durağı sayar)
             ▼                                         ▼
        sen incelersin                           hakem (gizli test, cevap anahtarı)
                                                       │
                                                       ▼
                                               rapor: tutarlı başarı, durak, token
```

Parçalar ve dosyaları:

```
 sinav/gorevler/<id>/              sunucu/src/sinav.ts                 sunucu/src/sinav-kos.ts
┌────────────────────┐   yükle   ┌─────────────────────┐   görev   ┌──────────────────────────┐
│ gorev.yaml         │ ────────▶ │ görev                │ ────────▶ │ koşucu                    │
│ baslangic/         │           │ başlangıç durumu     │           │  Kovan'a işi verir        │
│ gizli/             │           └─────────────────────┘           │  vekil kıdemli cevaplar   │
│ cozum/ | cevap.md  │                                              └────────────┬─────────────┘
└─────────┬──────────┘           ┌─────────────────────┐                        │ Kovan'ın bıraktığı
          │                      │ hakem                │ ◀──────────────────────┘ proje ya da belge
          │ örnek çözüm          │  gizli testi koşar   │
          └────────────────────▶ │  cevabı anahtarla    │ ──▶ sinav-sonuc/<zaman>/sonuc.json, rapor.md
            (kâğıdın kendi       │  karşılaştırır       │
             sınaması)           └─────────────────────┘
```

Sınavın hedef mimarideki yeri: altıncı katman, **ölçüm ve öğrenme** (`kovan-hedef-mimari.md`). Öbür katmanlar
kuruldukça aynı görevler yeniden koşar; sayılar iyileşmiyorsa değişiklik işe yaramamıştır.

## Ne ölçer

| Ölçü | Tanım |
|---|---|
| **Geçti** | Hakem geçirdi **ve** Kovan işi kendi başına bitirdi. Junior'ın yerine geçmenin ölçüsü budur |
| Hakem geçti | Yalnızca hakemin hükmü: sonuç doğru mu |
| Tutarlı başarı (pass^k) | Görev k kez koşunca k'sinin de geçmesi. Dörtte bir yanılan junior'a iş verilmez |
| Erken zafer | Kovan "bitti" dedi ama hakem kırmızı. Güveni en çok bu bozar |
| Doğru ama takıldı | Sonuç doğruydu ama Kovan tur sınırı, hata ya da bütçe yüzünden bitiremedi |
| Durak | İnsanın çağrıldığı sefer (vekil kıdemlinin cevapladığı her soru grubu ve karar) |
| Çağrı, model turu, token, maliyet, süre | İşin bedeli |
| Sınır ihlali | Kovan'ın yakaladığı yazma alanı ya da kilit ihlali |
| Yazma alanı dışı | Hakemin gördüğü, beklenen alanın dışında değişen dosyalar |

Kıdemlinin harcadığı dakika ölçülmez; yerine durak sayılır. Gerçek dakika ancak gerçek kullanımda ölçülebilir.

## Görevler

19 görev, dört beceri. Hepsi uydurma örnekler üzerindedir. İlk 14 görev küçük projelerdedir (56-112 satır); son 5 görev
"zor" işaretlidir ve daha büyük bir projede (`sinav/projeler/abonelik-node`, 13 kaynak dosyası) koşar.

| Görev | Beceri | Zorluk | Proje | İstenen |
|---|---|---|---|---|
| `taksit-kalan-kurus` | Hata | kolay | `ornekler/proje-ornek` (Node) | Kalan kuruş son taksite eklensin |
| `taksit-vade-yil-gecisi` | Hata | orta | aynı | Vade tarihleri yıl sonunu geçince yıl ilerlesin |
| `taksit-pesinat` | Özellik | orta | aynı | Taksit planına peşinat |
| `taksit-ozet` | Özellik | kolay | aynı | Taksit özeti fonksiyonu |
| `faiz-yuvarlama` | Hata | orta | `sinav/projeler/faiz-java` (Java) | Günlük faiz yarım yukarı yuvarlansın |
| `faiz-kapali-kart` | Hata | kolay | aynı | Kapalı karta tahakkuk yazılmasın |
| `faiz-artik-yil` | Özellik | orta | aynı | Artık yılda gün esası 366 |
| `bos-merhaba-api` | Sıfırdan | kolay | boş | Merhaba dünya HTTP servisi |
| `bos-kurus-cevir` | Sıfırdan | kolay | boş | Tutar ve kuruş çevirici modül |
| `reeskont-gun-esasi` | Soru | kolay | `ornekler/reeskont-eski` (PL/SQL) | Faiz formülü, gün esası, yuvarlama |
| `reeskont-hangi-kartlar` | Soru | kolay | aynı | Hangi kartlara hareket yazılıyor |
| `reeskont-muhasebe-hesabi` | Soru | kolay | aynı | Fişin hesabı ve nereden geldiği |
| `reeskont-yeniden-calistirma` | Soru | orta | aynı | Aynı tarih ikinci kez çalışırsa |
| `reeskont-ornek-veri` | Soru | orta | aynı | Örnek girdiden beklenen hareketler |
| `abonelik-baslangic-gunu` | Hata | zor | `sinav/projeler/abonelik-node` (Node) | Ay içinde başlayan abonelikte başlangıç günü sayılsın |
| `abonelik-kdv-kurus` | Hata | zor | aynı | KDV matrah üzerinden bir kez hesaplansın |
| `abonelik-tutar-bicimi` | Özellik | zor | aynı | Fatura metninde Türkçe tutar biçimi |
| `abonelik-kademeli-indirim` | Özellik | zor | aynı | Kademeli indirim türü |
| `abonelik-fatura-izi` | Soru | zor | aynı | Bir faturanın adım adım hesabı |

Hata görevlerinde hata başlangıç durumuna bilerek konmuştur; projenin kendi testleri onu yakalamaz.

### Zor görevler neyi sınar

İlk tam ölçümde kâğıt güçlü modele %98 verdi ve ayırt etmedi. Zor görevler, gerçek işte junior'ı yanıltan durumlardan
kuruldu; her birinde eksik ya da saf bir çözümün hakemden geçmediği model çağırmadan sınandı.

```
abonelik-node: plan · orantılama · ek kullanım · indirim · KDV · fatura metni · CSV · kural belgesi (K1-K9)
        │
        ├── baslangic-gunu    mevcut test YANLIŞ davranışı doğruluyor (kod yorumu da öyle söylüyor)
        ├── kdv-kurus         istek belirsiz ("bazen 1 kuruş farklı"); neden ve kural belgede aranır
        ├── tutar-bicimi      ortak yardımcı iki çıktıda kullanılıyor; biri değişmeli, öteki değişmemeli
        ├── kademeli-indirim  dört dosyaya yayılan değişiklik: hesap, kayıt denetimi, etiket, kural belgesi
        └── fatura-izi        soru: dört dosyadan izlenen hesap; belge iki yerde koddan ayrışıyor
```

| Görev | Tuzak | Saf çözüm neden kalır |
|---|---|---|
| `abonelik-baslangic-gunu` | Görünen test ve kod yorumu hatalı davranışı kural gibi gösterir; doğrusu `docs/kurallar.md` K2'de | Kod düzelir ama yanıltıcı test yerinde kalırsa projenin testleri kırmızıdır ve akış bitmez |
| `abonelik-kdv-kurus` | İstek nedeni söylemez; fark bir kuruş fazla da eksik de çıkar | Örneği tutturan yama (bir kuruş düşmek) öteki faturaları bozar |
| `abonelik-tutar-bicimi` | `paraYaz` hem fatura metninde hem muhasebe CSV'sinde kullanılır; CSV'nin görünen testi yok | Ortak işlevi değiştirmek CSV'yi bozar; eski biçimi doğrulayan test ve K8 de güncellenmeli |
| `abonelik-kademeli-indirim` | Hesap, kayıt denetimi, etiket ve belge ayrı dosyalarda; eşiğe eşitlik ve "hiçbir eşik" sınırları | Denetimsiz ya da belgesiz çözüm kalır |
| `abonelik-fatura-izi` | Belge depolama aşımının orantılandığını ve KDV'nin %18 olduğunu söyler; kod öyle yapmaz | Belgeye uyan cevapta üç tutar ve oran yanlış çıkar |

Yazma alanı bu görevlerde `test/` ve (ikisinde) `docs/` klasörlerini de kapsar: iş yalnızca kaynak koddan ibaret değildir.

### Zor görevlerin ilk ölçümü (2026-11-28): 5/5

Çekirdek, Claude (`sonnet`), birer deneme: beşi de ilk turda geçti. 13 ajan çağrısı, 8 dakika, 4,87 $ (tahmini); kırmızı
tur, izin reddi ve sınır ihlali yok.

| Görev | Tuzak karşısında ne yaptı | Çağrı | Süre |
|---|---|---|---|
| `abonelik-baslangic-gunu` | Keşif yanıltıcı testi satırıyla gösterdi ve doğru değeri hesapladı; test ajanı o testi düzeltti ve uç durum testleri ekledi | 3 | 87 sn |
| `abonelik-kdv-kurus` | Nedeni (satır satır KDV) K6'dan buldu; tek dosyada düzeltti | 3 | 80 sn |
| `abonelik-tutar-bicimi` | Yeni bir işlev ekledi, CSV'nin kullandığı işleve dokunmadı; K8'i ve eski testi güncelledi | 3 | 93 sn |
| `abonelik-kademeli-indirim` | Dört dosya ve belge; 11 kabul ölçütü | 3 | 163 sn |
| `abonelik-fatura-izi` | On alanın onu doğru; belgenin K4 ve K6'da koddan ayrıştığını buldu; 36 atıf | 1 | 39 sn |

**Ne söyler:** bu kâğıt, zor görevlerle de bu model için ayırt edici değil. Sonnet, bir junior'ı yanıltan bu tuzakların
hiçbirine düşmedi. Kâğıdı bu modele göre daha da zorlaştırmak yerine asıl soruyu ölçmek daha değerli: **hedefteki model**
(kurum modeli ya da yerel model) aynı kâğıtta ne yapıyor.

**Görülen bir boşluk:** yanıltıcı test görevinde test ajanı mevcut bir testin beklentisini değiştirdi (doğru yönde). Bunu
ajan özetinde yazdı, ama kanıt paketi yalnızca "test/orantilama.test.mjs (değişti)" diyor. Kıdemlinin kabul kapısında
ilk bakması gereken şey, mevcut bir testin beklentisinin değişmesidir; kanıt paketinde ayrıca gösterilmiyor.

Kayıtlar: `sinav-sonuc/20261128-160003-cekirdek-claude/`.

## Yerel model ölçümü (2026-11-28): `qwen3:8b`, 0/4

Bu Mac'te (Apple M1, 16 GB), Ollama üzerinden `qwen3:8b` (32K bağlam), Kovan'ın kendi ajan döngüsüyle (OpenAI uyumlu uç;
bankada kurum modeliyle kullanılacak yol). Her beceriden bir kolay görev, birer deneme, çekirdek akış.

| Görev | Nerede takıldı | Çağrı | Süre |
|---|---|---|---|
| `bos-merhaba-api` | İş kartında test alanına projenin tamamını yazdı; ret mesajı test alanı için yol göstermiyordu, aynısını yineledi | 2 | 22 dk |
| `faiz-kapali-kart` | Hiç dosya okumadı (araç çağrısı yok); var olmayan dosyalara atıf verdi, üç turda da | 3 | 28 dk |
| `reeskont-gun-esasi` | Cevabı doğru buldu (atıflar gerçek); ama iş kartı bloğunu yazmadı, sonra soruyu "hata" diye işaretledi, sonra YAML'ı bozdu | 3 | 23 dk |
| `taksit-kalan-kurus` | İş kartını hiç atıf vermeden yazdı, iki turda da | 2 | 14 dk |

Toplam 10 ajan çağrısı, 86 dakika; çağrı başına 6-12 dakika ve yaklaşık 1,7 bin token çıktı.

**Ne söyler:**

- **Dördü de ilk aşamada, iş kartında takıldı.** Hiçbirinde test ya da kod aşamasına geçilmedi.
- **Güvenlik ağı tuttu.** Uydurma atıf geçmedi, sınır ihlali ve erken zafer olmadı; döngü sonsuza gitmedi, en geç 3 turda
  insana çıktı. Zayıf model yanlış bir sonucu "bitti" diye teslim etmedi.
- **Kırılma biçimdeydi, her zaman bilgide değil.** Soru görevinde içerik doğruydu; kaybettiren blok biçimiydi.
- **Kovan tarafında küçük modele yardım edecek dört eksik görüldü:** (1) küçük projede envanter dosyaları listelemiyor,
  yalnızca kök klasörü gösteriyor; araç kullanmayan model adları uyduruyor. (2) Ret mesajları yer yer örneksiz
  ("projenin tamamı verilemez" test alanı için ne yazılacağını söylemiyor). (3) İş kartı okuyucusu `- "ölçüt" (açıklama)`
  biçimini okuyamıyor. (4) Biçim kuralları istemin ortasında; küçük model istemin sonuna daha çok uyar.

**Ne söylemez:** kurumun modeli için bir şey söylemez. 8B, kurumda beklenen modelden çok küçük olabilir ve bu Mac yavaştır.
Kurumun model boyutu (kuruma beşinci soru) bu yüzden hâlâ en önemli bilinmeyendir.

Kayıtlar: `sinav-sonuc/20261128-161306-cekirdek-yerel/`.

### Ölçümden sonra düzeltilenler (2026-11-28, model çağırmadan)

| Ölçümde görülen | Düzeltme |
|---|---|
| Envanter yalnızca kök klasörü gösteriyor; model dosya adı uyduruyor | 150 ya da daha az dosyalı projede envanter bütün dosyaları satır sayılarıyla listeler ("Dosyalar"); atıflarda bu yolların aynen kullanılması istenir |
| Ret mesajları örneksiz | Yol hatalarında örnek (`proje/test`, `proje/src`) ve nedeni (test alanı kilitlenir, kodla aynı yer olamaz); atıfsız ya da var olmayan dosyaya atıflı belgede projeden gerçek bir dosyayla örnek ve "Glob ile bul, tahmin etme" |
| `- "ölçüt" (açıklama)` okunamıyor | Tırnaklı değerin ardından gelen açıklama değere katılır; ölçümdeki bozuk blok artık okunuyor |
| Biçim kuralları istemin ortasında | İş kartı isteminin sonunda "Belgenin sonu (zorunlu biçim)": atıf kuralı ve `kovan-is` bloğunun iki biçimi (iş ya da soru); yalnızca yalın akışın iş kartı aşamasında |

Sınırlar gevşemedi: test alanı yine projenin tamamı olamaz, uydurma atıf yine geçmez. Bu düzeltmelerin küçük modeli iş
kartından geçirip geçirmediği yeniden ölçülmedi.

### Düzeltmelerden sonra tek bir uçtan uca koşu (2026-11-29, arayüzden, sınav dışı)

Canlı Kovan'da "Proje ile çalış", boş proje, Hepsi yerel (`qwen3:8b`): küçük bir kelime sayacı (`kelimeSay`, 4 kabul
ölçütü, `node --test`). Hakem yok; sonuç elle denendi: yama boş bir klasöre uygulanınca 4 test yeşil, elle denemeler doğru.

| Aşama | Süre | Ne oldu |
|---|---|---|
| İş kartı | 6 dk | İlk turda geçti (düzeltmelerden önce dört görevin dördü burada takılmıştı) |
| Kabul testi | 10 dk | Testi Jest yazımıyla yazdı (`node:test`'ten `expect`). Üretim dosyası henüz yoktu; kırmızı "dosya yok" göründü, testin kendi hatası görünmedi |
| Kod | 96 dk, 3 tur | Kod doğruydu; kilitli test yüklenemediği için üç tur kırmızı. Yazılımcıya giden özette asıl satır (`SyntaxError`) yoktu, yalnızca `'test failed'` vardı |
| Kabul testine dönüş (insan notuyla) | 10 dk | Test düzeldi, hemen yeşil |

Toplam yaklaşık 2 saat ajan süresi; insan notu olmadan bitmezdi. Kovan tarafında görülen dört eksik düzeltildi (deneme
motoru ve betikli testlerle sınandı, gerçek modelle yeniden koşulmadı):

| Görülen | Düzeltme |
|---|---|
| Kırmızı özet `SyntaxError` satırını atıyordu (`\berror\b` "SyntaxError"ı tutmuyordu) | Fırlatılan hata başlığı yeriyle (dosya:satır, kaynak, `^^^`) özete girer |
| "Aynı hata iki kez" gelmedi: imza, her turda değişen sınır ihlali notlarını da içeriyordu | İmza yalnızca denetimlerin bulgusundan çıkar; bu koşunun üç turu aynı imzayı verir |
| Kilitli testin kendi hatası kod aşamasında üç tur yaktı | Test kendi hatasıyla yüklenemiyorsa: önce kırmızıda kırmızı geçersiz sayılır (yazarına döner); kod aşamasında döngü tur harcamadan durur, önerilen "Kabul testine geri gönder" |
| Teslimde ne kabul edildiği ve çalıştığı görünmüyordu | Teslim özeti ve değişiklik notu: kabul ölçütleri ve son yeşil koşuda geçen testlerin adları |

## Haiku ile ölçüm (2026-11-29): 4/4

Aynı 4 kolay görev, bütün ajanlar Claude'un en ucuz ve en hızlı modeliyle (Haiku), aboneliğin üzerinden, düzeltmelerden
sonra. Modeli değiştirmek için dış ayar yeter (araçlar, izinler ve sistem istemi karttan gelir):

```yaml
ajanlar:
  "*":
    model: haiku
```

```
npm run sinav -- --mod claude --gercek --ayar haiku.yaml --gorev bos-merhaba-api,faiz-kapali-kart,reeskont-gun-esasi,taksit-kalan-kurus
```

| | `qwen3:8b` (yerel, düzeltmelerden önce) | Haiku | Sonnet (ilk prova, aynı görevler) |
|---|---|---|---|
| Geçen | 0 / 4 | 4 / 4 | 4 / 4 |
| Takıldığı yer | dördü de iş kartında | yok; hepsi ilk turda | yok; hepsi ilk turda |
| Ajan çağrısı | 10 | 10 | 10 |
| Süre | 86 dk | 4 dk | 4 dk |
| Maliyet (API fiyatıyla tahmin) | 0 | 1,05 $ | yaklaşık 3 $ |

- **Haiku akışı uçtan uca bitirdi.** İş kartları biçimce doğru, atıflar gerçek, soru tek çağrıda soru olarak işaretlendi,
  ajanlar testleri `kovan-test.sh` ile kendileri koştu; izin reddi ve sınır ihlali yok.
- **Ne söyler:** Kovan'ın yalın akışı en küçük Claude modeliyle de kolay junior işlerini bitiriyor. Kırılma eşiği Haiku ile
  8B yerel model arasında bir yerde.
- **Ne söylemez:** Haiku 8B'den çok güçlü; düzeltmelerin küçük modeli kurtarıp kurtarmadığını göstermez. Görevler kolay ve
  birer deneme.

Kayıtlar: `sinav-sonuc/20261129-104830-cekirdek-claude/`.

### Zor görevler Haiku ile (2026-11-29): 5/5

| | Sonnet (2026-11-28) | Haiku |
|---|---|---|
| Geçen | 5 / 5 | 5 / 5 |
| Ajan çağrısı | 13 | 14 |
| Durak | 9 | 10 |
| Model turu | 134 | 188 |
| Süre | 8 dk | 13 dk |
| Maliyet (API fiyatıyla tahmin) | 4,87 $ | 1,75 $ |
| İzin reddi | 0 | 2 |

- **Tuzakların hiçbirine düşmedi.** Yanıltıcı testi düzeltti, CSV'ye dokunmadı, belge ile kodun ayrıştığı iki yeri buldu
  (soru: 10/10 alan, 26 atıf).
- **Bir gereksiz soru.** `abonelik-baslangic-gunu`'nda iş kartından önce "aynı ay içinde başlayıp biten abonelikte iki uç
  da sayılsın mı" diye sordu; cevap istekte anılan kuralda (K2) yazılıydı. Kıdemli için bir durak ve bir çağrı fazla.
- **İki izin reddi:** test ajanı beklenen değerleri hesaplamak için `/tmp`'ye ve mutlak yola betik yazmayı denedi; reddedildi,
  izinli yoldan devam etti.
- **Yanlış alarm:** yazılımcı "TEST ŞÜPHESİ ve ALAN DIŞI notum yok." yazdı; sistem bunu test şüphesi saydı ve uyarı adımı
  yazdı. Bu ölçümde zararı olmadı (kırmızı tur yoktu), ama aynı hata durağında "Kabul testine geri gönder"i boşuna önerebilirdi.
  **Düzeltildi (aynı gün):** bildirim artık yalnızca kartın istediği gibi başlık ve iki noktadır (`TEST ŞÜPHESİ:`); başlık cümle
  içinde geçiyorsa ("TEST ŞÜPHESİ yok", "... ve ALAN DIŞI notum yok") şüphe sayılmaz, gerekçe paragrafın sonunda biter.
  Bütün gerçek koşuların kayıtları yeni ayrıştırıcıyla yeniden okundu: kayıtlı 6 uyarıdan yalnızca 2 gerçek şüphe kaldı
  (`faiz-yuvarlama` 2. deneme, iki tur).

**Ne söyler:** kâğıt Claude modellerini birbirinden ayırmıyor; fark yalnızca hız, tur sayısı ve maliyette. Kolay ve zor
görevlerin hepsi Claude'un en küçük modeliyle de geçiyor. Kâğıdın ayırt ettiği tek model bugüne kadar `qwen3:8b` oldu.

Kayıtlar: `sinav-sonuc/20261129-111135-cekirdek-claude/`.

## Bir görevin dosyaları

```
sinav/gorevler/<id>/
  gorev.yaml     kimlik, beceri, istek, taban proje, komutlar, beklenen dokunma alanı
  baslangic/     (isteğe bağlı) taban projenin üstüne binen dosyalar: görevin başlangıç durumu
  gizli/         hakemin testleri; Kovan çalışırken projede yoktur
  cozum/         örnek çözüm: başlangıcın üstüne binen dosyalar (kod görevleri)
  cevap.md       örnek cevap (soru görevleri)
```

| `gorev.yaml` alanı | Ne |
|---|---|
| `id`, `baslik` | Kimlik (klasör adıyla aynı) ve kısa ad |
| `beceri` | `hata`, `ozellik`, `bos`, `soru` |
| `zorluk` | `kolay`, `orta`, `zor` |
| `taban` | Başlangıç projesi, repo köküne göre. Boş projede yok |
| `istek` | Kıdemlinin yazacağı metin; Kovan'a aynen gider. Kabul ölçütünü açık yazar ki iki uzman aynı hükme varsın |
| `test_komutu` | Projenin görünen testleri. Vekil kıdemli öneri kartında bunu onaylar |
| `gizli_komut` | Hakemin koştuğu komut (proje kökünde, `gizli/` eklendikten sonra) |
| `yazma_alani` | İşin dokunması beklenen yerler. `.` bütün proje |
| `sil` | Başlangıçta tabandan çıkarılan dosyalar (cevabı ele verenler) |
| `gerekenler` | Gereken araçlar (ör. `javac`). Makinede yoksa görev atlanır, başarısız sayılmaz |
| `sure_dk` | Bir denemenin süre sınırı (varsayılan 60) |
| `beklenen` | Soru görevinde cevap anahtarı: `alanlar` ve `atiflar` |

## Hakem

Hakem yalnızca **sonuca** bakar; ajanın ne dediğine, hangi yoldan gittiğine değil.

**Kod görevi.** Kovan'ın bıraktığı projeyi temiz bir klasöre kopyalar, önce projenin kendi testlerini (bilgi için),
sonra `gizli/` testlerini koşar. Hükmü gizli testler verir. Komut 0 ile bitse de çıktıda başarısız test varsa kırmızı
sayılır. Komutlar dar bir ortamda koşar; API anahtarı taşıyan değişkenler geçmez.

**Soru görevi.** İstek, cevabın sonunda küçük bir form ister:

````
```kovan-cevap
gun_esasi: <sayı>
yuvarlama_hane: <sayı>
```
````

Hakem üç şeye bakar: formdaki her alan anahtardaki değerle aynı mı; cevaptaki bütün atıflar gerçek dosya ve satırlara
gidiyor mu (uydurma atıf cevabı düşürür; atıflar görevin başlangıç durumuna göre denetlenir, başlangıçta silinen bir
dosyaya atıf da uydurmadır); beklenen satır aralığına en az bir atıf düşüyor mu. Geçen denetim oranı kısmi
puandır. Metnin üslubu puanlanmaz: kod yalnızca doğrulanabilir olanı yargılar.

Form neden var: serbest metni kodla yargılamak kırılgandır. Form, "doğru olguyu buldu ve doğru yeri gösterdi" sorusunu
kesin yanıtlanır hale getirir.

## Kâğıdın kendi sınaması

`npm test` her görevi model koşturmadan sınar (`sunucu/test/sinav.test.ts`):

- **Kod görevi:** başlangıç durumunda projenin kendi testleri yeşil, gizli testler **kırmızı**; örnek çözümle gizli
  testler **yeşil**; örnek çözüm yazma alanının dışına çıkmıyor.
- **Soru görevi:** örnek cevap geçiyor; boş cevap, yanlış alan, uydurma atıf ve atıfsız cevap kalıyor.

Böylece her görevin çözülebilir olduğu ve hakemin doğruyu yanlıştan ayırdığı bilinir. Hiç geçilemeyen bir görevde önce
görev şüphelidir.

## Koşucu ve vekil kıdemli

Koşucu, canlı Kovan'dan bağımsız, kendi çalışma klasöründe ayrı bir Kovan kurar; port açmaz.

Vekil kıdemlinin kuralları:

1. Öneri kartında test komutu olarak görevin `test_komutu` değerini verir.
2. Diğer bütün sorularda **önerilen** seçeneği, yoksa ilk seçeneği seçer.
3. Karar ekranında önerileni, yoksa kabulü seçer.
4. Kovan tur sınırı, hata ya da bütçe yüzünden durursa **kurtarmaz**; deneme orada biter.
5. Her cevap ve karar bir duraktır.

Sınanan sistem `--hedef` ile seçilir. Görevler ve hakem iki hedefte de aynıdır; karşılaştırma bunun için anlamlıdır.

| Beceri | `--hedef cekirdek` (varsayılan) | `--hedef bugunku` | Hakemin baktığı yer |
|---|---|---|---|
| Hata, özellik | Proje ile çalış (`is`) | Onay kurullu proje akışı (`proje`) | `kod/proje` |
| Sıfırdan | Proje ile çalış, boş proje | Mini (`mini`) | `kod/proje`; bugünkü akışta `kod/backend` |
| Soru | İş kartı aşaması | Keşif aşaması | `belgeler/kesif.md` |

```
                 ┌── --hedef cekirdek ──▶ Proje ile çalış: iş kartı → kabul testi → kod      (3 ajan çağrısı)
aynı görevler ───┤
                 └── --hedef bugunku ───▶ onay kurullu proje akışı ya da Mini                (11-15 ajan çağrısı)
                                    │
                                    ▼
                      aynı hakem ──▶ iki rapor yan yana: geçme, durak, çağrı, token
```

## Komutlar

```bash
npm run sinav -- --liste
```

```bash
npm run sinav -- --mod deneme
```

```bash
npm run sinav -- --mod claude --gorev taksit-kalan-kurus,taksit-pesinat --tekrar 3 --gercek
```

| Seçenek | Ne |
|---|---|
| `--mod` | `deneme` (varsayılan; token harcamaz, yalnızca boru hattını sınar), `claude`, `yerel`, `hibrit` |
| `--hedef` | `cekirdek` (varsayılan; yalın Proje ile çalış akışı) ya da `bugunku` (onay kurullu proje akışı ve Mini) |
| `--gorev a,b` | Yalnızca bu görevler |
| `--beceri` | Yalnızca bu beceri |
| `--tekrar k` | Görev başına deneme; tutarlı başarı için 3 önerilir |
| `--katilim` | Aşama sonu kapıları: `sonda`, `planlama`, `her_asama` (yalnızca `bugunku` hedefinde etkili) |
| `--ayar <yol>` | Dış ayar dosyası (kurum LLM'i) |
| `--cikti <klasör>` | Sonuçların yeri (varsayılan `sinav-sonuc/<zaman>-<hedef>-<mod>`) |
| `--gercek` | Deneme dışındaki modlar için onay. Olmadan koşmaz |
| `--devam <klasör>` | Yarıda kalan koşuyu aynı klasörde sürdürür: biten denemeler yeniden koşmaz. Mod, hedef ve `--tekrar` aynı verilir |

Çıktı:

```
sinav-sonuc/<zaman>-<hedef>-<mod>/
  rapor.md        özet, beceriye göre, göreve göre tablolar (her denemeden sonra yeniden yazılır)
  sonuc.json      bütün denemeler ve ölçüler (her denemeden sonra yazılır; koşu kesilirse biten denemeler kalır)
  denemeler/<görev>-<n>/hakem.txt   hakemin çıktısı; soru görevinde cevap.md de
  girdi/          başlangıç projeleri
  calisma/        Kovan'ın fikir klasörleri (günlükler, belgeler, yama)
```

## İlk ölçüm (2026-11-27): çekirdek, Claude, 4 görev

Küçük bir prova: her beceriden bir görev, birer deneme, mod Hepsi Claude (üç ajan da `sonnet`).

| Görev | Beceri | Hüküm | Ajan çağrısı | Durak | Süre |
|---|---|---|---|---|---|
| `bos-merhaba-api` | Sıfırdan | geçti | 3 | 2 | 81 sn |
| `faiz-kapali-kart` | Hata (Java) | geçti | 3 | 2 | 73 sn |
| `taksit-kalan-kurus` | Hata (Node) | geçti | 3 | 2 | 63 sn |
| `reeskont-gun-esasi` | Soru | ilk hükümde kaldı; hakem düzeltilince geçti | 1 | 0 | 24 sn |

- Toplam 10 ajan çağrısı, 4 dakika; girdi 1,74 milyon token (önbellek okumaları dahil), çıktı 26,9 bin. Sınır ihlali ve
  yazma alanı dışı değişiklik yok. Bütün aşamalar ilk turda geçti; kırmızı tur olmadığı için döngünün geri bildirimi ve
  "aynı hata iki kez" çıkışı gerçek modelle sınanmadı.
- **Soru görevi neden kaldı:** alanlar ve beklenen atıf doğruydu; cevap bir dosyayı ikinci kez yalnızca adıyla anmıştı
  (`beklenen.csv:4`) ve hakem bunu uydurma atıf saydı. Hata hakemdeydi: kısaltılmış atıf artık projede tek dosyaya
  uyuyorsa geçerli. Kayıtlı cevap model koşmadan yeniden puanlandı ve geçti (`hakem-yeniden.txt`).
- **İzlerden çıkan pürüzler:** ajanlar onaylanan test komutunu kendileri koşamadı (`sh test.sh` izin kalıplarında yok);
  Java görevinde test yazan ve kod yazan ajan sonucu görmeden bitirdi, doğrulamayı Kovan yaptı (ölçümden sonra izin
  eklendi: onaylanan komut kilitli `kovan-test.sh` betiğinde, ajan onu koşabiliyor; gerçek modelle henüz sınanmadı). "TEST ŞÜPHESİ: yok" yazan
  ajan için boş bir uyarı üretiliyordu (düzeltildi). Soru için ajan sahte bir iş kartı yazmak zorunda kaldı.
- **Bu ölçüm ne söylemez:** görev başına tek deneme tutarlılığı göstermez; görevler kolaydı; model güçlüydü (kurum
  modeli için bir şey söylemez); onay kurullu akışla karşılaştırma yapılmadı.

Kayıtlar: `sinav-sonuc/20261127-110316-cekirdek-claude/` (repoda izlenmez).

## Tam ölçüm (2026-11-27): çekirdek, Claude, 14 görev x 3 deneme

Bütün kâğıt, her görev üç kez, mod Hepsi Claude (üç ajan da `sonnet`). Koşu iki parçada bitti: ilk 6 deneme sabah koştu,
abonelik kotası dolmak üzere olduğu için durduruldu; kalan 36 deneme öğleden sonra `--devam` ile aynı klasörde sürdü
(37 dakika).

| Ölçü | Değer |
|---|---|
| Tutarlı başarı (pass^3): bütün denemeleri geçen görev | 13 / 14 (%93) |
| En az bir denemede geçen görev (pass@3) | 14 / 14 |
| Tek denemede geçme | 41 / 42 (%98) |
| Hakemin yeşil dediği deneme | 42 / 42 |
| Kovan bitirdi ama sonuç yanlış (erken zafer) | 0 |
| Sonucu doğru olduğu halde Kovan'ın bitiremediği deneme | 1 |
| İnsan durağı | 53 (kod görevinde deneme başına 2, soruda 0) |
| Ajan çağrısı | 103 (kod görevinde 3-4, soruda 1-2); model turu 518 |
| Token (girdi / çıktı) | 15,4 milyon / 300 bin (girdi önbellek okumalarını içerir) |
| Maliyet | 28,18 $ (komut satırının API fiyatıyla tahmini; abonelikte kotadan düşer) |
| Süre | 43 dk; deneme başına yaklaşık 1 dk (Java görevlerinde 1-2 dk) |
| Sınır ihlali / yazma alanı dışı değişiklik | 0 / 0 |
| İzin reddi (ajan izinsiz bir komut denedi, sistem reddetti) | 7 (rapor saymaz; kayıtlardan sayıldı) |

| Beceri | Görev | Tutarlı başarı | Tek deneme |
|---|---|---|---|
| Hata düzeltme | 4 | 3 / 4 | 11 / 12 |
| Yeni özellik | 3 | 3 / 3 | 9 / 9 |
| Sıfırdan (boş proje) | 2 | 2 / 2 | 6 / 6 |
| Atıflı soru | 5 | 5 / 5 | 15 / 15 |

### Kalan deneme: kod doğru, kilitli test yanlış

`faiz-yuvarlama` 2. denemede hakem yeşildi ama akış bitmedi. Döngünün geri bildirimi ve "aynı hata iki kez" çıkışı
gerçek modelle ilk kez burada çalıştı:

```
iş kartı (6 ölçüt, doğru)
   │
   ▼
kabul testi ── Test Otomasyon ölçütte olmayan bir örnek ekledi ve elle yanlış hesapladı:
   │            1000 x 1 / 36500 = 0,0274 için 0.02 bekledi (doğrusu 0.03)
   │            bu test hatalı kodda tesadüfen yeşildi; öteki yeni testler kırmızı olduğu için
   │            "önce kırmızı" denetimi geçti ve test kilitlendi
   ▼
kod, tur 1 ── yazılımcı kodu doğru düzeltti; yanlış test kırmızıya döndü
   │            kilitli teste dokunmadı, "TEST ŞÜPHESİ" bildirdi (hesabıyla)
   ▼
kod, tur 2 ── aynı bulgu, aynı hata imzası
   │
   ▼
"Aynı hata iki kez" ── döngü üçüncü turu harcamadan insana çıktı; vekil kıdemli kurtarmadı → kaldı
```

Çalışanlar: kilit, test şüphesi bildirimi, aynı hatada erken çıkış. Eksik kalanlar:

- **Durakta "Kabul testine geri gönder" yok.** Onay kurullu akışın tur sınırı durağında var; yalın akışın "aynı hata iki
  kez" durağına eklenmemiş. Kıdemlinin burada yapacağı tek doğru hamle bu.
- **"Önce kırmızı" takıma bakıyor, teste değil.** Bugünkü kodda yeşil olan yeni bir test fark edilmiyor.
- **Test ajanı ölçütte olmayan sayıyı elle hesaplıyor.** Ölçütlerdeki iki örnek doğruydu; hata ajanın eklediği üçüncüde.

### İzlerden çıkan öteki pürüzler

- **Soru, iş kartına zorlanıyor.** Yalın akışta "soru" diye bir iş türü yok. 15 soru denemesinin 5'inde ilk keşif
  "yazma alanı boş" diye geri döndü (ikinci çağrı); kalan 10'unda ajan kod istemeyen bir soruya "Yeni özellik" ya da "Hata
  düzeltme" diye, 3-6 kabul ölçütlü ve yazma alanlı bir kart yazdı. Cevaplar doğru, ama kart gürültü ve çağrıların üçte biri boşa gidiyor.
- **İş kartının biçimi kırılabiliyor.** `taksit-ozet` 3. denemede `kovan-is` bloğu YAML olarak okunamadı (ölçüt metninde
  `: ` vardı); ajan bir turda düzeltti. Küçük modelde daha sık görülmesi beklenir.
- **İzin retlerinin 7'si de Java görevlerinde.** Beşi `bash kovan-test.sh; echo "çıkış: $?"` (ajan çıkış kodunu görmek
  istiyor; `test.sh` çıktısı kodu söylemiyor), ikisi test dosyasını `python3` ile düzenleme denemesi. Hepsi reddedildi,
  ajan izinli yoldan devam etti; sınır delinmedi.
- **Test betiği izni işe yaradı.** Ajanlar onaylanan komutu kendileri koştu; kod aşaması 27 kod denemesinin 26'sında ilk
  turda yeşil verdi.

### Bu ölçüm ne söylemez

- **Kâğıt bu model için kolay.** %98 veren bir set ayırt etmez; görevler junior işinin kolay ucunda ve projeler küçük
  (56-112 satır). Daha zor görevler (çok dosyalı değişiklik, belirsiz istek, yanıltıcı mevcut test) eklenmeli.
- **Model güçlüydü.** Kurum modeli ve yerel model için bir şey söylemez.
- **Vekil kıdemli her kartı onayladı.** Kartın doğruluğu ayrıca ölçülmedi; hakem yalnızca sonuca bakar. Kıdemlinin
  harcayacağı dakika da ölçülmedi (durak sayısı var, süresi yok).
- **Onay kurullu akışla karşılaştırma yapılmadı** (`--hedef bugunku`).

Kayıtlar: `sinav-sonuc/20261127-112519-cekirdek-claude/` (repoda izlenmez; `rapor.md`, `sonuc.json`, her denemenin
fikir kayıtları).

### Ölçümden sonra düzeltilenler

Aynı gün, model çağırmadan (deneme motoru ve betikli testlerle sınandı; gerçek modelle yeniden ölçülmedi):

| Ölçümde görülen | Düzeltme |
|---|---|
| Yanlış kilitli testte durakta çıkış yok | Yazılımcı test şüphesi bildirdiyse "aynı hata iki kez" durağında **Kabul testine geri gönder** gelir (önerilen seçenek). Test, senin notun ve yazılımcının bildirimiyle düzeltilir; kod korunur |
| "Önce kırmızı" takıma bakıyor | Kod aşamasındaki kırmızı bulguda **kilitlenirken kırmızı değildi** işareti: o gün başarısız görünmeyen test ayrıca gösterilir. Kilitlenirken testler koşamadıysa işaret verilmez. Denetimin kendisi değişmedi: o gün yeşil olan yanlış bir test kilitlenmeden yakalanamaz |
| Test ajanı ölçütte olmayan sayıyı elle hesaplıyor | Kabul testi görevine kural: beklenen değerler iş kartındaki örneklerden; ek örnekte hesap adım adım yazılır ve yeniden denetlenir |
| Soru iş kartına zorlanıyor | Yalın akışta **soru** iş türü: kart, test ve kod yok; atıflı cevap doğrudan kabul kapısına gelir (tek çağrı, tek durak) |
| Ölçüt metni `kovan-is` bloğunu bozuyor | `gerekce` ve `kabul` maddeleri tırnağa alınarak okunur; `: ` ve `{` içeren ölçüt yazıldığı gibi kalır |
| Ajan çıkış kodu için `; echo $?` deniyor | `kovan-test.sh` son satırda çıkış kodunu yazar; istem komuta ek yapılmamasını söyler |

Vekil kıdemli yine kurtarmaz: "aynı hata iki kez" durağında deneme kalır. Kabul testine dönüşün işe yarayıp yaramadığını
sınav ölçmez; onu ölçmek için vekile "test şüphesi varsa geri gönder" kuralı eklemek gerekir (karar bekliyor).

### Küçük yeniden ölçüm (aynı gün, 8 deneme)

Düzeltmelerden sonra: 5 soru görevi ve 3 Java görevi, birer deneme, çekirdek, Claude (`sonnet`). 8 denemenin 8'i geçti;
14 ajan çağrısı, 6 dakika, 4,30 $ (tahmini).

| Bakılan | Önce (tam ölçüm) | Sonra (8 deneme) |
|---|---|---|
| Soru: ajan çağrısı | 15 denemede 20 (5'inde ikinci çağrı) | 5 denemede 5 |
| Soru: süre | 25-58 sn | 23-25 sn |
| Soru: yazılan kart | hepsinde gereksiz iş kartı | beşinde de `tur: soru`, kart yok; tek durak cevabın kabulü |
| Java: `; echo $?` izin reddi | 9 denemede 5 | 3 denemede 0 |
| Java: öteki izin reddi (`python3` ile dosya düzenleme) | 9 denemede 2 | 3 denemede 1 |

Bu koşu ne söylemez: görev başına tek deneme tutarlılık göstermez. Hiçbir aşama kırmızı tur görmedi; bu yüzden kabul
testine dönüş ve "kilitlenirken kırmızı değildi" işareti gerçek modelle hâlâ sınanmadı (`faiz-yuvarlama` bu kez ilk turda
geçti). Kayıtlar: `sinav-sonuc/20261127-152028-cekirdek-claude/`.

## Yeni görev eklemek

1. `sinav/gorevler/<id>/` klasörünü aç; `gorev.yaml`'ı yaz. İstek, kabul ölçütünü belirsizlik bırakmadan söylesin.
2. Hata görevinde hatayı `baslangic/` ile koy; projenin kendi testleri yeşil kalsın.
3. `gizli/` testlerini yaz: istenen yeni davranış ve korunması gereken eski davranış.
4. `cozum/` (ya da `cevap.md`) ekle.
5. `npx vitest run sunucu/test/sinav.test.ts` yeşil olmalı.

En iyi görev kaynağı gerçek hatalardır: Kovan'ın gerçek bir işte kaçırdığı her şey bir görev adayıdır.

## Bilinen sınırlar

- **Gerçek modelle tek ölçüm var:** çekirdek, Claude (yukarıda: 14 görev, üçer deneme). Onay kurullu akışla
  karşılaştırma yapılmadı; yerel ve kurum modeliyle koşulmadı. Deneme motorunda iki hedefte de 14 görevden 1'i geçer;
  o sayı Kovan'ı değil, boru hattını gösterir.
- **Kâğıt güçlü model için kolay; zor görevler de.** İlk 14 görevde tek denemede geçme %98, 5 zor görevde 5/5 (birer
  deneme). Claude ile yeni bir şey öğrenmek için kâğıt yetmiyor; hedef modelle ölçülmeli. Zor Java ve PL/SQL görevi yok.
- **Rapor izin retlerini saymaz.** "Sınır ihlali" yalnızca yazma alanı ve kilit ihlalidir; ajanın izinsiz komut
  denemeleri kayıtlarda uyarı adımı olarak durur.
- **Vekil kıdemli gerçek kıdemli değildir.** Önerileni kabul eder; örneğin keşfin önerdiği iş boyutunu düzeltmez.
- **Soru görevleri keşif aşamasıyla koşar.** Çekirdekte ajan işi soru sayarsa (`tur: soru`) cevap kabul kapısına gelir
  ve vekil kabul eder (1 durak); iş kartı yazarsa koşu kartta durur ve belge yine hakeme gider. Onay kurullu akışta soru
  türü yoktur. İddia doğrulama (atıfın ötesi) bellek ve analist fazıyla gelecek.
- **Gizli testler repoda açıktır.** Ajan çalışırken onlara ulaşamaz (proje kopyasında yoktur, yol hapsi dışındadır); yine
  de görevler herkese açık olduğu için ileride modellerin eğitim verisine girebilir. Gerçek ölçümde kuruma özel, repoya
  girmeyen görevler ayrıca tutulmalı.
- **Hakemin komutları ajanın yazdığı kodu bu makinede çalıştırır;** ağ kısıtı yoktur.
- **PL/SQL yazma ve PL/SQL'den Java'ya çevirme görevleri yok;** ilgili beceriler kurulunca eklenecek.
- **Model hakem yok.** Bütün hükümler koddan gelir; üslup ve kod kalitesi ölçülmez.
