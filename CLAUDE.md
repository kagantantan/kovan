# Kovan: Claude Code için proje notları

Kovan, sınırları belli ajanlardan oluşan, tarayıcıdan yönetilen bir yazılım ekibi. Bir fikri ya da var olan (ya da boş) bir projedeki işi (hata, özellik, entegrasyon, sıfırdan küçük iş), akış tanımındaki aşamalardan geçirir. Her aşamada bir ajan üretir, sınır denetimi ve testler koşar, onay kurulu (paralel ajanlar) onaylar ya da düzeltme ister; sonra Büyük Birader işin tamamına bakar (veto edebilir) ve kapı açıksa aşamanın kararları kullanıcının onayına gelir. Ekip bir soruda anlaşamazsa soru kullanıcıya gelir. Yalın akışta (Proje ile çalış, `akislar/is.yaml`) onay kurulu, oylama ve Büyük Birader yoktur: iş kartını kullanıcı onaylar, hakem testlerdir. Hedef: junior yazılımcı ve analistin işini, kıdemlinin az zamanıyla yapmak; ölçüsü junior sınavı (`sinav/`). Kullanıcı belgesi: `README.md`.

## Komutlar

- `npm install`: Node 20.19+ ya da 22.12+ gerekir
- `npm test`: Vitest. Gerçek `claude`'u ya da bir LLM'i çağırmaz
- `npx vitest run sunucu/test/kurum-llm.test.ts`: tek dosya
- `npm run typecheck`: sunucu ve arayüz
- `npm run build`: arayüzü `arayuz/dist`'e derler; `npm start` bunu sunar
- `npm start`: http://127.0.0.1:8765. `npm run deneme` token harcamaz
- `npm run gelistir`: Vite (5173), API isteklerini çalışan Kovan'a (8765) yönlendirir
- `npm run sinav -- --mod deneme`: junior sınavı (görev → Kovan → hakem → rapor); `--liste` görevleri sayar. Deneme dışındaki modlar gerçek model çağırır ve `--gercek` ister

Bir değişikliği bitmiş saymadan önce: `npm run typecheck && npm test && npm run build`.

## Yapı

| Yol | Ne |
|---|---|
| `sunucu/src/orkestrator.ts` | Durum makinesi: aşamalar, Üret → Doğrula döngüsü, onay kurulu, Büyük Birader (hüküm, veto), aşama sonu onay kapısı, ajanla konuşma, ortak karar (oylama), yazma alanı ve kilit denetimi, süre/bütçe/tur sınırları, kurtarma |
| `sunucu/src/motor.ts` | `Motor` arayüzü. `ClaudeMotoru` (`claude -p`, abonelik), `OllamaMotoru` (aynı CLI, yerel model), `DenemeMotoru` |
| `sunucu/src/uyumlu.ts` | OpenAI uyumlu motor (kurum içi LLM). Her ajan çağrısını `sunucu/src/ajan/kovan-ajan.ts` alt sürecinde çalıştırır |
| `sunucu/src/ajan/` | Kovan'ın kendi ajan döngüsü (`dongu.ts`) ve araçları (`araclar.ts`: Read, Write, Edit, MultiEdit, Glob, Grep, Bash) |
| `sunucu/src/kasa.ts` | API anahtarı için işletim sisteminin kasası (Ayarlar ekranındaki "kalıcı" kayıt) |
| `sunucu/src/ayarlar.ts` | `kovan.yaml` ve dış ayar dosyası (`--ayar`, `KOVAN_AYAR`) katmanları, doğrulama |
| `sunucu/src/kartlar.ts`, `akislar.ts` | Ajan kartları (`ajanlar/*.md`) ve akışlar (`akislar/*.yaml`) |
| `sunucu/src/kaynak.ts` | Ekleri içe alma, envanter, kod atıfları denetimi |
| `sunucu/src/geri-bildirim.ts` | Yalın akışın döngüsü: kırmızı testten kısa özet (görülen), aynı hatayı tanıyan imza, beklenen/görülen bulgusu, denenenler |
| `sunucu/src/proje.ts` | Mevcut proje üzerinde iş: projenin birebir kopyası (`kod/proje/`, `.kovan/proje-asil/`), test komutu önerisi, yama üretimi (`cikti/`) |
| `sunucu/src/plan.ts` | `kovan-plan`, `kovan-gelisim`, `kovan-adr`, `kovan-is` (öneri kartı) ve `kovan-ozet` (karar özeti) blokları, iş kalemi şablonu, `kosul` ve öneri kartı yer tutucuları |
| `sunucu/src/sunucu.ts`, `depo.ts`, `tipler.ts` | Fastify API, kayıtlar (`calisma/F-xxx/.kovan/`), sunucu ile arayüzün paylaştığı tipler |
| `arayuz/src/` | Vite + React arayüz. Tasarım notları: `arayuz/TASARIM.md` |
| `sunucu/src/sinav.ts`, `sinav-kos.ts` | Junior sınavı: görev tanımı, başlangıç durumu, hakem (gizli test, cevap anahtarı), özet (pass^k); koşucu ve vekil kıdemli |
| `sinav/` | Sınav görevleri (`gorevler/<id>/`: `gorev.yaml`, `baslangic/`, `gizli/`, `cozum/` ya da `cevap.md`), taban projeler (`projeler/faiz-java`, zor görevler için `projeler/abonelik-node`). Belge: `sinav/BENIOKU.md` |
| `sunucu/test/` | Vitest. Ortak yardımcılar ve sahte `claude`: `sunucu/test/yardimci/` |
| `ornekler/` | `kurum-ayar.ornek.yaml` (dış ayar), `reeskont-eski/` (uydurma bir PL/SQL eski sistem; sınavın soru görevleri onu kullanır), `proje-ornek/` (mevcut proje işi için uydurma, bilerek hatalı küçük proje; deneme motoru ve testler onu kullanır) |

## Kurallar

- **Dil:** tanımlayıcılar, yorumlar, arayüz metinleri, hata mesajları ve test adları Türkçe; mevcut stile uy. Standartlaşmış teknik terimler İngilizce kalır (tool calling, endpoint, streaming).
- **Repo herkese açık:** kişi, kurum ya da şirket adı, e-posta ya da iç adres yazma. Örneklerde `kurum`, `llm.kurum.local` gibi nötr adlar kullan.
- **Sırlar:** API anahtarı ayar dosyasına, repoya, günlüğe, isteme ya da `/api/durum`'a girmez. Ayarda yalnızca yeri durur (`anahtar_degiskeni` ya da `anahtar_dosyasi`); `ayarlar.ts` anahtarın kendisini reddeder. Anahtar alt sürece `KOVAN_LLM_ANAHTAR` ile geçer ve Bash'in ortamından silinir. Ayarlar ekranından girilen anahtar bellekte ya da işletim sisteminin kasasında (`sunucu/src/kasa.ts`: Anahtar Zinciri, Secret Service) durur; kasaya stdin'den yazılır. Testler kasaya dokunmaz (`kovanOlustur()` varsayılan `kasa: null`). Bunu koruyan testler var; gevşetme.
- **Ajan yetkisi kartta:** dış ayar yalnızca `motor`, `model`, `yerel_model`, `sure_dk`, `butce_usd`, `efor` değiştirir. Araçlar, izinler ve sistem promptu dışarıdan genişletilmez.
- **Sınırlar:** yazma alanı ve kilitli dosyalar orkestratörde denetlenir. Araçlarda yol hapsi (`..`, mutlak yol, sembolik bağ) ve Bash izin kalıpları (`Bash(npm test:*)`, `$( )` yasak) var. Bunları gevşeten bir değişiklikten önce sor.
- **Mevcut proje işi (`akislar/proje.yaml`):** verilen klasöre ve sürüm kontrolüne asla yazılmaz; çıktı yalnızca yamadır. Yazma alanı öneri kartından gelir ve kullanıcı onaylamadan yürürlüğe girmez (`.kovan/is.json`); yollar `isCikar`/`isDenetle` denetiminden geçer. Test komutunu kullanıcı onaylar; ajan çıktısından komut alınıp koşturulmaz. Sır taşıyabilecek dosyalar (`.env`, anahtar, sertifika) kopyalanmaz. Bunları gevşeten bir değişiklikten önce sor.
- **Yalın akış (`akislar/is.yaml`, `yalin: true`):** mevcut proje işinin bütün sınırları aynen geçerlidir (klasöre yazılmaz, çıktı yamadır, yazma alanı ve test komutu kullanıcı onayından gelir, sır dosyaları kopyalanmaz). Kalkan yalnızca onay kurulu, oylama, Büyük Birader ve ara kapılardır; akış dosyası `yalin: true` iken onaycı ya da kapı tanımlarsa yüklenmez. Kabul ölçütleri iş kartında kullanıcı onayıyla yürürlüğe girer ve her aşamanın istemine aynen girer (tek doğruluk kaynağı). Kabul testi kilitlenir ve önce kırmızı görülür; kırmızı bulgu beklenen/görülen biçimindedir; aynı hata iki tur üst üste gelirse döngü kullanıcıya çıkar (imza yalnızca denetim bulgusundan; sınır notları sayılmaz); test kendi hatasıyla yüklenemiyorsa (`testYuklenemiyor`) önce kırmızı geçersizdir, kod aşamasında döngü tur harcamadan kullanıcıya çıkar. Değişiklik notu ajana yazdırılmaz, kayıtlardan derlenir. Boş proje yalnızca bu akışta başlar. Kilitli kabul testi yalnızca kullanıcının "Kabul testine geri gönder" kararıyla (notla) yeniden açılır; ajan kilidi açamaz. Soru (`tur: soru`, yalnızca bu akışta) iş kartı, test ve kod aşamalarını atlar: yazma alanı ve test komutu yürürlüğe girmez, yama çıkmaz, atıf denetimi sürer, tek kapı cevabın kabulüdür. Ajan yetkisine tek ek (kullanıcı onayladı): onaylanan test komutu kilitli `kod/kovan-test.sh` betiğine yazılır ve kod yazan, Bash'i olan ajan kartındaki izinlere ek olarak yalnızca `Bash(bash kovan-test.sh)` iznini alır; betik komut değişince Kovan tarafından yeniden yazılır, ajan değiştirirse geri alınır. Başka kalıp ekleme. Bunları gevşeten bir değişiklikten önce sor.
- **Büyük Birader ve konuşma salt okunur:** `ajanlar/buyuk-birader.md` yalnızca `Read, Glob, Grep` alır; konuşma (`sor`) çağrılarında ajan ne olursa olsun yazma ve Bash aracı verilmez. Veto kanıt ister (kanıtsız veto DİKKAT'e düşer), kullanıcının kararını veto edemez, aşama başına `en_fazla_veto` ile sınırlıdır ve hata verirse akışı kilitlemez. Kapıda onaylar karar defterine yazılmaz (yalnızca değişiklikler); kilit ve ADR yazımı kapı onayından sonradır (`asamaTamamla`). Bunları gevşeten bir değişiklikten önce sor.
- **Testlerde kapı ve Büyük Birader kapalı:** `kovanOlustur()` varsayılan `katilim: "sonda"` ve `buyuk_birader.acik: false` verir; açmak için `ayar` ile geç (`sunucu/test/kapi.test.ts`).
- **Testler ağa çıkmaz:** sahte `claude` (`sunucu/test/yardimci/sahte-claude.mjs`), sahte Ollama ve sahte OpenAI uyumlu sunucu kullan. Davranış değişikliği test ister.
- **Test ortamı:** `kovanOlustur()` varsayılan olarak dış ayarı kapatır (`dis_ayar: null`); geliştiricinin `KOVAN_AYAR`'ı testlere sızmasın.
- **Replatform akışı üründen kaldırıldı:** `akislar/` altında yok, arayüzde seçeneği yok. Motordaki `kaynak: zorunlu` yolu ve replatforma özgü bölümler hâlâ duruyor ve test sabitiyle (`sunucu/test/yardimci/akislar/replatform.yaml`, `geciciKok()` onu geçici köke ekler) sınanıyor; temizliği ayrı bir iş. Ürüne geri ekleme.
- **Sınav:** her görev `sunucu/test/sinav.test.ts`'te kendi kendini sınar (başlangıç gizli testlerde kırmızı, örnek çözüm yeşil; soru görevinde örnek cevap geçer, uydurma atıf kalır). Görev eklerken ya da değiştirirken bu test yeşil kalmalı. Hakem yalnızca sonuca bakar; gizli testler Kovan'ın çalışma kopyasına girmez. Gerçek modelle koşu token ya da saat harcar: önce sor.
- **Belge:** yeni bir ayar, motor ya da hata mesajı eklediğinde README'nin ilgili bölümünü ve Sorun giderme tablosunu güncelle.
- **Sürüm** `package.json`'da durur; arayüz ve `/api/durum` oradan okur.

## Durum (v0.8)

- Motorlar: Claude (abonelik), Ollama (yerel Qwen, hibrit mod), OpenAI uyumlu (kurum içi LLM), deneme.
- Başlangıçlar: proje ile çalış (yalın akış; klasör ya da boş proje), sıfırdan ekip akışı (mini, standart, tam yığın), onay kurullu mevcut proje işi (küçük, orta, büyük yol öneri kartından).
- Yalın akış gerçek modelle bir kez ölçüldü: sınavın 14 görevi, üçer deneme, Claude (sonnet). 42 denemenin 41'i geçti (pass^3 13/14), erken zafer 0, sınır ihlali 0, 103 ajan çağrısı, 43 dk (`sinav/BENIOKU.md`, "Tam ölçüm"). Onay kurullu akışla karşılaştırma (`--hedef bugunku`) yapılmadı; yerel ve kurum modeliyle hiç denenmedi. Kâğıt bu model için kolay (tavan etkisi); daha zor görev gerek.
- Ölçümün gösterdiği eksikler düzeltildi (deneme motoru ve betikli testlerle sınandı). Küçük bir yeniden ölçümde (8 deneme: 5 soru, 3 Java; hepsi geçti) soru yolu ve test betiği gerçek modelle çalıştı; kırmızı tur olmadığı için kabul testine dönüş ve "kilitlenirken kırmızı değildi" işareti gerçek modelle sınanmadı. Düzeltmeler: "aynı hata iki kez" durağında, yazılımcı test şüphesi bildirdiyse "Kabul testine geri gönder" (yalın akışta da); kod aşamasındaki kırmızı bulguda "kilitlenirken kırmızı değildi" işareti (`.kovan/kirmizi-taban.json`; "önce kırmızı" yine takıma bakar); yalın akışta soru iş türü (`tur: soru`); `kovan-is` bloğunda `gerekce` ve `kabul` maddeleri tırnağa alınarak okunur (`isGovdesiniOnar`); `kovan-test.sh` çıkış kodunu yazar.
- Yerel `qwen3:8b` ile arayüzden bir uçtan uca koşu (boş proje, kelime sayacı): bitti ve doğru, ama 2 saat ve bir insan notu gerekti; görülen dört Kovan eksiği düzeltildi, gerçek modelle yeniden koşulmadı (`sinav/BENIOKU.md`).
- Ajanın testleri kendisi koşması (kilitli `kovan-test.sh` ve tek ek izin) gerçek modelle bu ölçümde sınandı: ajanlar betiği koştu, betik dışındaki 7 komut denemesi reddedildi.
- Hedef mimari ve fazlar: repo kökünde `kovan-hedef-mimari.md` (izlenmiyor). Kurulan: sınav (faz 0), çekirdek (faz 1; olay günlüğü hariç). Sırada: ölçümün gösterdiği düzeltmeler, eski akışla karşılaştırma, bellek ve analist, beceriler (PL/SQL), ölçek.
- Onay kapıları (`katilim`: planlama, her_asama, sonda), Büyük Birader (her aşamada hüküm, veto) ve ajanla konuşma: yalnızca deneme motoruyla sınandı. Küçük yerel modelin (`qwen3:8b`) `kovan-ozet` bloğunu ve Büyük Birader'in JSON hükmünü tutarlı üretip üretmediği ölçülmedi.
- Modlar: hibrit, yerel, claude, deneme. Dış ayar `modlar` ile daraltabilir, `claude: false` ile Claude'u kapatabilir.
- Doğrulanmamış varsayım: hedef kurumun LLM servisi OpenAI uyumlu `/v1/chat/completions` sunuyor, tool calling açık, anahtar `Authorization: Bearer` başlığında. Gerçek servise karşı henüz denenmedi.
- Mevcut proje işi gerçek bir projeyle ve gerçek bir modelle henüz denenmedi (yalnızca deneme motoru ve `ornekler/proje-ornek`). Büyük projede her ajan çağrısından önceki anlık kopya (`onKopyaAl`) yavaş olabilir; ölçülmedi.
- Bilinen sınırlar: kurum LLM'ine istekler akışsız (streaming yok); Windows'ta başlatıcı `Baslat.cmd` (yalnızca biçimi ve içindeki node parçaları sınanıyor: `baslat-windows.test.ts`), Git for Windows'un bash'i gerekir, denenmedi; kurum bilgisayarına kurulum BT onayı ister; kurum LLM'inde maliyet 0 görünür.
- Junior sınavı kuruldu: 19 görev. İlk 14'ü deneme motoruyla uçtan uca sınandı ve çekirdek hedefinde Claude ile bir kez koşuldu; son 5'i zor görevlerdir (`abonelik-*`: yanıltıcı mevcut test, belirsiz istek, ortak yardımcı tuzağı, çok dosyalı değişiklik, belgesi koddan ayrışan soru). Zor görevler Claude ile birer denemeyle koşuldu: 5/5, hepsi ilk turda. Kâğıt bu model için ayırt edici değil. Yerel `qwen3:8b` ile 4 kolay görev (Kovan'ın kendi ajan döngüsü, Ollama): 0/4, dördü de iş kartında takıldı (araç kullanmama, uydurma atıf, blok biçimi); sınır ihlali ve erken zafer yok. Ölçümün gösterdiği dört Kovan eksiği düzeltildi (küçük projede envanterde bütün dosyalar, örnekli ret mesajları, `isGovdesiniOnar`'da tırnaklı madde + açıklama, yalın iş kartı isteminin sonunda biçim özeti); yerel modelle yeniden ölçülmedi. Aynı 4 görev bütün ajanlar Haiku iken (dış ayar `ajanlar: "*": { model: haiku }`): 4/4, hepsi ilk turda, 4 dk; 5 zor görev Haiku ile de 5/5 (13 dk). `testSuphesi()` yalnızca başlık ve iki noktalı bildirimi (`TEST ŞÜPHESİ:`) şüphe sayar; gerçek koşulardaki 16 farklı cümleyle sınanır (`yalin.test.ts`). Soru hakemi atıfları görevin başlangıç durumuna göre denetler. Koşucu her denemeden sonra kayıt yazar ve `--devam` ile kaldığı yerden sürer. Sınav bugünkü akışları (proje, mini, keşif) de sürebilir (`--hedef bugunku`); o hedef gerçek modelle koşulmadı.
- Sıradaki adaylar: README sonundaki Yol haritası (sıfırdan başlangıçta da öneri kartı, yaşayan belgeler, Büyük Birader'in vetolarının isabet oranı); Kovan'ın kendi akışlarını Temporal üzerinde dayanıklı yürütmek (konuşuldu, başlanmadı, kapsamı netleştirilmeli).
