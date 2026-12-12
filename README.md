# Kovan · sınırları belli ajanlardan bir yazılım ekibi

Bir fikir yazıyorsun. Kod yazılmadan önce ekip derin planlama yapıyor: Ürün Sahibi kapsamı, İş Analisti analizi, UX Tasarımcı prototipi, Mimar teknik planı çıkarıyor; Proje Yöneticisi işi sıralı iş kalemlerine (P1, P2...) bölüyor; Test Analisti senaryoları, Test Otomasyon test altyapısını hazırlıyor. Sonra her kalem önce kendi kabul testiyle başlıyor, testler kilitleniyor, kodu BE ya da FE yazılımcısı ancak o zaman yazıyor. Her aşama bir onay kurulundan geçiyor, testler gerçekten çalıştırılıyor.

Ajanlar takıldıklarında **önce kendi aralarında oy veriyor**; oybirliği çıkarsa sana sorulmuyor. Anlaşamadıklarında ya da karar para, hukuki risk gibi senin vermen gereken türdense sana seçenekli soru geliyor, kimin neyi seçtiğiyle birlikte. Teslimden sonra Ürün Sahibi gelişim önerileri getiriyor; her birini sana "olmalı mı?" diye soruyor, kabul ettiklerinle yeni sürüm başlıyor. Hepsini tarayıcıdan izleyip yönetiyorsun.

Ekip akışının yanında yalın bir yol da var: **Proje ile çalış**. Projeni (ya da boş bir projeyi) ve isteğini verirsin; iş tek sayfalık iş kartına çevrilir, kartı sen onaylarsın, önce kabul testi sonra kod yazılır. Onay kurulu yoktur, hakem testlerdir; üç ajan çağrısı ve iki kapıyla biter. Çıktı yama dosyası ve kanıt paketidir.

Her şeyin tepesinde **Büyük Birader** izler: her aşamanın sonunda işin tamamına bakar, kapsamdan sapmayı ve kararlarla çelişkiyi yakalarsa aşamayı veto eder. Sonra **senin kapın** gelir: o aşamada alınan kararlar madde madde önüne düşer; onaylar ya da değiştirirsin, mimari seçenekler arasından sen seçersin, emin olamadığın yerde ajana soru sorarsın.

Ürün teslim edildikten sonra da iş bitmez: **var olan bir projede hata düzeltme, yeni özellik ya da entegrasyon** için projenin klasörünü verir, isteğini yazarsın. Kovan projeyi okur, işin türünü ve boyutunu önerir; sen onaylarsın. Küçük işte önce hatayı yakalayan test yazılır, sonra düzeltme; büyük işte planlama derinleşir. Projene dokunulmaz, sonuç bir yama dosyasıdır.

**Hibrit çalışır:** kodu yerelde **Qwen** (Ollama) yazar; analiz, tasarım ve onayları **Claude** yapar. Kod makineden çıkmamalıysa **Hepsi yerel** modu bütün ajanları yerel modelde çalıştırır. Kurumun kendi LLM'i varsa (OpenAI uyumlu bir API ve bir anahtar) bütün ajanlar ona bağlanır; adres, anahtarın yeri ve ajan ayarları repo dışındaki bir ayar dosyasından gelir, Claude Code da gerekmez.
**Qwen yazar, Claude onaylar, testler karar verir, sen yön verirsin.**

![Ekip anlaşamadı: Mevzuat'ın sorusu oylarla birlikte geliyor](docs/soru-karti.png)

---

## İçindekiler
1. [Amaç](#amaç)
2. [Mimari](#mimari)
3. [Kararlar: önce ekip, gerekirse sen](#kararlar-önce-ekip-gerekirse-sen)
4. [Büyük Birader ve onay kapıları](#büyük-birader-ve-onay-kapıları)
5. [Derin planlama ve iş kalemleri](#derin-planlama-ve-iş-kalemleri)
6. [Gelişim önerileri ve yeni sürüm](#gelişim-önerileri-ve-yeni-sürüm)
7. [Proje ile çalış: iş kartı, test, kod](#proje-ile-çalış-iş-kartı-test-kod)
8. [Mevcut proje üzerinde iş: hata, özellik, entegrasyon](#mevcut-proje-üzerinde-iş-hata-özellik-entegrasyon)
9. [Hızlı başlangıç](#hızlı-başlangıç)
10. [Hibrit için yerel Qwen kurulumu](#hibrit-için-yerel-qwen-kurulumu)
11. [Kurum içi LLM ile çalıştırmak](#kurum-içi-llm-ile-çalıştırmak)
12. [Ekip ve onay kurulları](#ekip-ve-onay-kurulları)
13. [Üretilen uygulamanın yığını](#üretilen-uygulamanın-yığını)
14. [Büyütmek](#büyütmek)
15. [Junior sınavı](#junior-sınavı)
16. [Kovan'ı geliştirmek](#kovanı-geliştirmek)
17. [Sorun giderme](#sorun-giderme)
18. [Yol haritası](#yol-haritası)

---

## Amaç

### Problem
Tek bir LLM'e "şunu yap" demenin beş sorunu var:
- **Kapsam kayar:** model istenmeyeni ekler, isteneni atlar.
- **Uydurur:** emin görünen yanlışları kimse yakalamaz.
- **Doğrulama yok:** "çalışıyor" demesi, çalıştığı anlamına gelmez.
- **Sormaz:** belirsizlikte sessizce bir varsayım seçer, iş yanlış yöne gider.
- **Görünmez:** hangi karar neden alındı, ne kadar sürdü, neye mal oldu, bilinmez.

### Yaklaşım
Bir yazılım ekibinin rollerini, **sınırları sistemce uygulanan** dar rollü ajanlara bölmek:
- Her ajan yalnızca kendi işini yapar. Yalnızca kendisine verilen belgeleri görür, yalnızca kendi klasörüne yazar.
- Her aşama bir **Üret → Doğrula** döngüsüdür. Doğrulama iki katmanlıdır: LLM'den bağımsız **çalışan testler** ve başka rollerden oluşan bir **onay kurulu**.
- Testler **koddan önce** yazılır ve **kilitlenir**. Yazılımcı testi değiştirip "geçirmiş" gibi yapamaz.
- **Üreten ve onaylayan model farklıdır** (hibritte Qwen yazar, Claude onaylar). Farklı modeller farklı hataları yakalar.
- **Önce plan, sonra kod:** kapsam, analiz, teknik plan ve teslim planı onaylanmadan kod yazılmaz; iş küçük kalemlere bölünür, her kalem kendi kabul testiyle başlar.
- **Önce ekip, sonra sen:** yanlış bir varsayım işi boşa çıkaracaksa ajan soru sorar; soru önce ekipte oylanır, anlaşamazlarsa açıklamalı seçeneklerle sana gelir. Para ve hukuki risk gibi kararlar doğrudan sende. Tur sınırında, kalıcı hatada ve teslimde de karar seninle.

### Hedefler
- Kişisel proje fikirlerini uçtan uca, çalışan ve testli koda dönüştürmek.
- Kıdemlinin junior'a vereceği işleri (hata, özellik, sıfırdan küçük iş) az insan zamanıyla ve testle kanıtlanmış biçimde bitirmek; bunu bir sınavla ölçmek.
- Teslimden sonraki hayatı da taşımak: var olan bir projede hata, yeni özellik ve entegrasyon işlerini, işin boyutuna uygun bir yoldan, projeye dokunmadan yapmak.
- Her adımı görünür kılmak: kim, ne zaman, kaçıncı turda, hangi motorda, kaç token, ne kadar sürede.
- Maliyeti dengelemek: ağır kodlama yerelde (Qwen), muhakeme ve onay Claude'da.
- Ölçerek büyümek: yeni ajan, ölçülen bir hata türünü yakalamak için eklenir. "Daha çok ajan daha iyidir" varsayımı yok.

### Kapsam dışı
- Çok kullanıcılı ya da internete açık kurulum. Kovan yalnızca `127.0.0.1`'de çalışır.
- Kurum içi kodu kurumunun izin vermediği biçimde işlemek. Kodun nereye gittiğini mod belirler: Hepsi yerel'de bu makinede kalır, Hibrit ve Hepsi Claude'da Claude'a gider (bkz. [Gizlilik](#gizlilik-hangi-modda-ne-makineden-çıkar)).
- Tam otonomi. İnsan kapısı bilinçli bir tasarım kararıdır.

---

## Mimari

### Genel bakış

```mermaid
flowchart LR
    K(["Sen<br/>tarayıcı"]) -->|"HTTP · 127.0.0.1"| S["sunucu.ts<br/>Fastify + arayüz (Vite, React)"]
    S --> O["orkestrator.ts<br/>durum makinesi"]
    O --> KA[("ajanlar/*.md<br/>ajan kartları")]
    O --> AK[("akislar/*.yaml<br/>akışlar")]
    O --> FS[("calisma/F-xxx/<br/>belgeler · kod · günlük · .kovan")]
    O -->|"bash test-*.sh"| T["deterministik testler"]
    O --> M{"motor.ts<br/>motor seçimi"}
    M -->|"analiz · tasarım · onay"| C["claude -p<br/>Claude aboneliği"]
    M -->|"kod yazımı"| Q["claude -p → Ollama<br/>Qwen (yerel)"]
    M -->|"deneme"| D["sahte motor"]
```

Kovan tek bir Node.js sürecidir (TypeScript, `tsx` ile derlemeden çalışır). Dış servis, kuyruk ya da veritabanı yoktur: her fikrin durumu kendi klasöründe okunabilir JSON dosyalarıdır. Ajanlar `claude -p` (Claude Code headless) alt süreçleri olarak çalışır. Yerel model de **aynı harness**'tan geçer: Claude Code'un araçları, izin kuralları ve çalışma dizini sınırları yerel ajanlar için de aynen geçerlidir. Değişen tek şey, isteklerin Ollama'nın Anthropic uyumlu API'sine gitmesidir.

### Bileşenler

| Dosya | Sorumluluk |
|---|---|
| `sunucu/src/orkestrator.ts` | Durum makinesi. Aşamaları sırayla yürütür; Üret → Doğrula döngüsü, paralel onay kurulu, ortak karar (oylama), ajan soruları ve karar defteri, iş kalemlerinin açılması, gelişim önerileri ve yeni sürüm, yazma alanı ve kilit denetimi, süre/bütçe/tur sınırları, yeniden başlatmada kurtarma |
| `sunucu/src/uyumlu.ts`, `sunucu/src/ajan/` | OpenAI uyumlu motor (kurum içi LLM) ve Kovan'ın kendi ajan döngüsü: araçlar (Read, Write, Edit, MultiEdit, Glob, Grep, Bash), yol hapsi, komut izinleri, Qwen'in metin biçimindeki araç çağrıları; her çağrı ayrı süreçte |
| `sunucu/src/kaynak.ts` | Ekleri içe alır (kopya, atlananlar, Word → HTML, Windows-1254/UTF-16 → UTF-8, zip, sınırlar), kaynak envanteri, kod atıfları denetimi |
| `sunucu/src/geri-bildirim.ts` | Yalın akışın döngüsü: kırmızı testten kısa özet (görülen), aynı hatayı tanıyan imza, beklenen/görülen bulgusu, denenenler |
| `sunucu/src/fark.ts` | Yamanın ekranda satır satır gösterilen hali (eklenen, silinen, satır numaraları); yama dosyasından okunur, model çağrılmaz |
| `sunucu/src/harita.ts` | [Proje haritası](#proje-haritası): klasörün taranması, dosyaların pakete ve bölüme ayrılması, not istemleri ve cevabın okunması, kaldığı yerden süren koşu, işin istemine giren bölüm |
| `sunucu/src/sinav.ts`, `sinav-kos.ts` | [Junior sınavı](#junior-sınavı): görevler, hakem, koşucu, rapor |
| `sunucu/src/plan.ts` | `kovan-plan` ve `kovan-gelisim` bloklarını okur ve denetler; kalem şablonunu her kalem için somut aşamalara açar |
| `sunucu/src/motor.ts` | Motorlar. `ClaudeMotoru` (abonelik), `OllamaMotoru` (aynı harness + yerel model), `DenemeMotoru` (token harcamaz). `claude --help`'ten bayrak tespiti, JSON çözümleme, kalıcı/geçici hata ayrımı, soru bloğu ayrıştırma |
| `sunucu/src/sunucu.ts` | Fastify: derlenmiş arayüz, JSON API, ajan çıktılarının yalıtılmış önizlemesi, host ve köken denetimi |
| `sunucu/src/depo.ts` | Fikir ve adım kayıtları: `calisma/F-xxx/.kovan/fikir.json` ve `adimlar.json`, atomik yazım |
| `sunucu/src/kartlar.ts`, `akislar.ts`, `ayarlar.ts` | Ajan kartları, akış tanımları ve doğrulaması, `kovan.yaml` |
| `sunucu/src/tipler.ts` | Sunucu ile arayüzün paylaştığı tipler |
| `arayuz/src/` | Vite + React + TypeScript arayüz: petek şeridi, karar yuvası, zaman çizelgesi, dosyalar, ajanlar, akışlar. Tasarım notları: `arayuz/TASARIM.md` |
| `ajanlar/`, `akislar/` | Ekibin ve sürecin kendisi. Kod değil, yapılandırma |
| `sunucu/test/` | Vitest: uçtan uca akışlar, sınırlar, motorlar (sahte `claude` ve sahte Ollama ile), HTTP güvenliği |

### Bir aşamanın yaşam döngüsü

```mermaid
flowchart TD
    G["Aşamaya giriş"] --> U["Üret<br/>aşamanın ajanı"]
    U -->|"kovan-soru bloğu"| OK{"Ekip oylar<br/>PO, TKM, ANLZ"}
    OK -->|oybirliği| U
    OK -->|anlaşamadı| SQ[["Sen cevaplarsın<br/>oylar kartta"]]
    SQ --> U
    U --> SN["Sınır denetimi<br/>yazma alanı + kilit"]
    SN --> TK{"Test komutu<br/>(varsa)"}
    TK -->|kırmızı| B["Bulgular"]
    TK -->|yeşil| KU{"Onay kurulu<br/>paralel"}
    KU -->|hepsi ONAY| BB{"Büyük Birader<br/>işin tamamına bakar"}
    BB -->|VETO, kanıtla| B
    BB -->|UYGUN ya da DİKKAT| KP[["Senin kapın<br/>kararları onayla ya da değiştir"]]
    KP -->|değiştir| U
    KP -->|onay| IL["Tamamla ve ilerle<br/>kilit, ADR"]
    KU -->|DÜZELT| B
    KU -->|SORU| OK2{"Ekip oylar"}
    OK2 -->|oybirliği| U
    OK2 -->|anlaşamadı| SK[["Sen cevaplarsın"]]
    SK -->|"karar + bulgular"| U
    B --> TS{"Tur sınırı?"}
    TS -->|hayır| U
    TS -->|evet| H[["Sen karar verirsin<br/>bir tur daha · Claude'a devret · onaycıyı çıkar · devam · durdur"]]
```

- Kırmızı koda onay kurulu çağrılmaz; önce testler yeşile döner.
- **Tur sınırı ekranı engelin türünü söyler:** "Testler geçmedi" (test komutu hata verdi, kurul hiç çağrılmadı), "Sistem denetimi geçmedi" (zorunlu blok eksik ya da ajan alanının dışına yazdı), "Onay kurulu ikna olmadı" (yalnızca kurul gerçekten düzeltme istediyse), birden fazlaysa "Aşama tamamlanamadı". Altında tek cümlelik neden yazar.
- **Sahte yeşil yakalanır:** test komutu 0 ile bitse de çıktısında başarısız test varsa (betik `|| exit 0` ya da `|| true` ile hatayı yutuyorsa) sonuç kırmızı sayılır.
- **Unutulan karar özeti tur yakmaz:** ajan işi bitirip yalnızca sondaki `kovan-ozet` bloğunu unuttuysa (ya da bozuk yazdıysa) Kovan aynı ajandan, araç vermeden, yalnızca bu bloğu ister ve belgeye ekler. Zaman çizelgesinde "Karar özeti (ek çağrı)" görünür.
- **Onaycının sorusu kaybolmaz:** onaycı DÜZELT ile birlikte soru da sorduysa önce soru cevaplanır (ekip oylar ya da sana gelir); cevap karar defterine, bulgular üreticiye gider.
- **Yalnızca önemli bulgu durdurur.** Onaycı her bulgunun başına önemini yazar: **ÖNEMLİ** (kabul kriterini, alınmış bir kararı, eşdeğerliği ya da güvenliği bozuyor; iş çalışmaz ya da test edilemez) ya da **KÜÇÜK** (ifade, açıklama eksiği, biçim, "şu da olsa iyi olur"). Önem yazılmamış bulgu önemli sayılır. Bulguların hepsi küçükse aşama durmaz: zaman çizelgesinde "Küçük notlarla onay" ve "İyileştirme notları" görünür; notlar aşama başka bir nedenle yeni tura girerse yazara "İyileştirme önerileri", bu belgeyi girdi alan sonraki ajanlara "Girdilere dair notlar" olarak gider. Kayıt `.kovan/fikir.json`'da (`notlar`) ve inceleme dosyasında durur.
- **Kapsam dışı onaycıyı sen çıkarabilirsin.** Tur sınırında, kapsamı yoksa atlanabilen bir onaycı (akışta `atlanabilir: true`; hazır akışlarda yalnızca Mevzuat) düzeltme istediyse **Bu fikirde devreden çıkar** seçeneği çıkar. Seçersen onaycı bu fikrin sonraki aşamalarında çağrılmaz, bu aşamadaki düzeltme istekleri düşer, karar defterine "Onay kurulundan çıkarılan" yazılır. Tek engel o idiyse aşama yeniden yazılmadan yeniden doğrulanır; başka engel de varsa kalan bulgularla yeni tur açılır. Güvenlik, test ve eşdeğerlik onaycıları çıkarılamaz. Kapsamın olmadığını baştan biliyorsan fikri açarken de çıkarabilirsin: Yeni fikir formunun **Onay kurulu** bölümünde "Mevzuat ve Uyum bu fikirde çağrılmasın"ı işaretle (API'de `kapsam_disi: ["mevzuat"]`). Onaycı hiçbir aşamada çağrılmaz, karar defterine yazılır ve yeni sürüme taşınır.
- Onay kurulu geçirdikten sonra **Büyük Birader** bakar, sonra (o aşamada kapı açıksa) **karar sana gelir**; kilitler ve mimari karar kayıtları ancak senin onayından sonra yazılır. Ayrıntı: [Büyük Birader ve onay kapıları](#büyük-birader-ve-onay-kapıları).
- Bulgular, üreten ajana bir sonraki turda "Düzeltme istekleri" olarak gider; önceki çıktısı da yanında gider, belgeyi baştan yazmaz.
- **Belge bütünlüğü.** Revizyonda yeni belge öncekinin tamamı olmalı. Önceki sürümdeki bir kimlik (E5, H2, K3, FARK-1...) yeni sürümde yoksa ya da belge yarıdan fazla kısaldıysa, sistem belgeyi onay kuruluna göndermeden geri çevirir ve önceki sürümü yeniden yürürlüğe koyar. Bir kural bilerek kaldırılıyorsa kimliği "Kaldırılanlar" bölümünde yazılır.
- **Sorular sana anlaşılır gelir.** Ajanlara, soruyu belgeyi görmemiş birine sorar gibi yazmaları söylenir: E18, H1 gibi kimlikler tek başına kullanılmaz, dosya ve satır numarası soruya girmez, somut bir örnek verilir.
- **Onay korunur (token tasarrufu).** Revizyon turunda yalnızca düzeltme isteyen onaycılar yeniden bakar; önceki turda ONAY veren bakmaz, zaman çizelgesine "Onay korundu" düşer. Testler ve sistem denetimleri (atıf, plan, ADR) her turda koşar. Aşamaya geri gönderilince ya da aşama yeniden doğrulanınca herkes yeniden bakar. Kapatmak için `kovan.yaml`'da `onayi_koru: false`.
- Onaycı soru sorduysa, cevabından sonra yazar ajan kararını ve aynı turdaki DÜZELT bulgularını tek turda işler; kurul yeniden bakar.
- Geri gönderilen bir aşamadan sonraki aşamalar **yeniden yazılmaz**, yalnızca yeniden doğrulanır. Sorun bulunursa normal döngü işler.

### Bir ajan çağrısı

```mermaid
sequenceDiagram
    autonumber
    participant O as Orkestratör
    participant M as Motor
    participant C as claude -p
    participant L as Model
    O->>O: istem = görev + alınan kararlar + izinli girdiler + düzeltme istekleri
    O->>O: kod/ anlık kopyası (yazma alanı denetimi için)
    O->>M: AjanCagrisi (rol, model, araçlar, izinli komutlar, cwd, süre)
    M->>C: bayraklar + ortam (abonelik ya da Ollama)
    C->>L: Messages API
    L-->>C: yanıt ve araç çağrıları
    C-->>M: JSON (result, usage, total_cost_usd, permission_denials)
    M-->>O: AjanSonucu
    O->>O: soru var mı, alan ve kilit denetimi, belge ve adım kaydı, günlük
```

`claude -p`'ye giden başlıca bayraklar: `--output-format json`, `--model`, `--system-prompt` ya da `--append-system-prompt`, `--tools`, `--allowedTools`, `--permission-mode acceptEdits` (yalnızca yazan ajanlarda), `--json-schema` (onaylarda), `--max-budget-usd`, `--no-session-persistence`. Kovan, yüklü `claude` sürümünün desteklemediği bayrakları göndermez.

### Bir fikrin durumları

```mermaid
stateDiagram-v2
    [*] --> sirada
    sirada --> calisiyor
    calisiyor --> bekliyor: ajan sorusu, tur sınırı, kalıcı hata, bütçe, teslim
    bekliyor --> sirada: cevabın ya da kararın
    calisiyor --> durduruldu: Durdur
    bekliyor --> durduruldu: Durdur
    durduruldu --> sirada: Devam ettir
    calisiyor --> tamamlandi: son aşama
    tamamlandi --> [*]
```

Sunucu kapanırsa yarıda kalan işler bir sonraki açılışta `bekliyor` durumuna alınır ve "Tekrar dene" seçeneğiyle sana sorulur.

### Akışlar

```mermaid
flowchart TB
    subgraph G1 ["Derin planlama · Claude · kod yok"]
        direction LR
        F(["Fikir"]) --> B["Kapsam ve kabul paketi<br/>PO"] --> A["Analiz belgesi<br/>ANLZ"] --> UX["UX tasarım<br/>UX"] --> P["Teknik plan<br/>TKM"] --> TP["Teslim planı<br/>PJY: P1, P2, P3"]
        TP --> TS["Test senaryoları<br/>KTST"] --> TA["Test altyapısı<br/>OTOM"]
    end
    subgraph G2 ["Her iş kalemi için, bağımlılık sırasıyla"]
        direction LR
        KT["Kabul testi<br/>OTOM, kilitlenir"] --> IK["İş kalemi<br/>BCKD ya da FE, yerel Qwen"]
    end
    subgraph G3 ["Teslim"]
        direction LR
        BR["Birleştirme<br/>OTOM, bütün testler"] --> TE["Teslim paketi<br/>PJY"] --> K[["Kabul<br/>sen"]] --> GE["Gelişim önerileri<br/>PO, sana sorar"]
    end
    G1 --> G2 --> G3
```

Tam yığın akış yukarıdaki gibi. Standart akışta UX ve FE kalemleri yok. Mini akış kısa yol: Brif → Otomatik testler → BE → Kabul (onay kurulu ve ortak karar yok).

| Akış | Ne için | Aşamalar | Deneme motorunda çağrı (3 kalem) |
|---|---|---|---|
| **Proje ile çalış** | var olan projede hata ve özellik; boş projede sıfırdan küçük iş | iş kartı → baz çizgisi → kabul testi → kod → kabul → yama ve kanıt paketi | 3 |
| **Mini** | küçük BE işleri | Brif → Otomatik testler → BE → Kabul | 5 |
| **Standart (BE)** | arayüzsüz işler | planlama (6 aşama) → kalemler → birleştirme → teslim → kabul → gelişim | ~64 |
| **Tam yığın (FE+BE)** | arayüzlü işler | yukarıdaki + UX tasarım, FE kalemleri | ~64 |
| **Mevcut proje üzerinde iş** | var olan projede hata, özellik, entegrasyon | keşif → öneri kartı → baz çizgisi → (küçük: kıran test → düzeltme) ya da (orta, büyük: fark analizi → teslim planı → kalemler → birleştirme) → değişiklik notu → kabul → yama | 11 (küçük iş) |

Yeni fikir ekranında akışı değil, **nereden başladığını** seçersin: *Proje ile çalış* (yalın akış; klasör ya da boş proje), *Sıfırdan (ekip akışı)* (Mini, Standart, Tam yığın arasından seçersin) ya da *Mevcut proje (onay kurullu)*. İlkinde ve sonuncusunda akış seçimi yoktur. Otomatik replatform akışı kaldırıldı: bir sistemi yeniden yazmak artık ayrı bir akış değil, "Proje ile çalış" içinde istenen işlerdir.

Derin planlama bilerek pahalı: kod yazılmadan önce kapsam, analiz, plan ve testler onaylanmış olur. Küçük işi tam yığına sokma; her soru ve düzeltme turu birkaç çağrı ekler.

### Sınır modeli: katmanlı savunma

| Katman | Nerede uygulanır | Ne sağlar |
|---|---|---|
| Rol, görev, "yapma" listesi | ajan kartı (prompt) | Ajan kendi işine odaklanır |
| Ne okuyabilir | akıştaki `girdiler` | Ajan yalnızca kendisine verilen belgeleri ve senin kararlarını görür |
| Araçlar | `--tools` | Belge ve onay ajanlarında hiç araç yok |
| Komut izni | `--allowedTools` | Yalnızca kartta izinli komutlar; gerisi reddedilir ve "İzin reddi" olarak görünür |
| **Yazma alanı** | çalıştırma öncesi/sonrası karşılaştırma | Ajan kendi klasörü dışına yazarsa değişiklik geri alınır, "sınır ihlali" kaydedilir |
| **Kilit** | SHA-256 + geri alma | Testler ve tasarım onaydan sonra değiştirilemez |
| Doğrulama | `bash test-be.sh` / `test-fe.sh` | Kod gerçekten çalıştırılır; LLM'in "çalışıyor" demesi yetmez |
| Onay kurulu | paralel inceleyenler, JSON şemalı karar | Hepsi ONAY vermeden aşama geçmez |
| **Soru sınırı** | orkestratör (`en_fazla_soru_turu`) | Ajan seni darlamaz; hak dolunca varsayımla devam etmesi söylenir |
| **Ortak karar** | orkestratör (`ortak_karar`) | Sorular önce kurulda oylanır; oybirliği yoksa, oy okunamazsa ya da biri "sahibine bırak" derse sana gelir |
| **Salt okunur kaynak** | kilit + salt okunur aşama | Eklerin kopyasına kimse yazamaz; iş kartını yazan ajan hiçbir dosyaya yazamaz, yazarsa geri alınır |
| **Kod atıfları** | atıf denetimi | Keşif ve iş kartı belgesindeki her `proje/<dosya>:<satır>` ve `kaynak/<dosya>:<satır>` gerçek bir dosya ve satıra gitmeli; uydurma atıf geri döner |
| **Büyük Birader** | onay kurulundan sonra, salt okunur | İşin tamamına bakar; veto kanıt ister, senin kararını veto edemez, aşama başına veto sınırı var, hiçbir şeye yazamaz |
| **Onay kapısı** | orkestratör (`katilim`) | Kapı açık aşamada kararları onaylamadan aşama tamamlanmaz; kilit ve mimari karar kayıtları onaydan sonra yazılır |
| **Konuşma** | salt okunur çağrı | Soru sorulan ajan dosya yazamaz, komut çalıştıramaz; cevabı sen karara bağlamadan hiçbir şey değişmez |
| **Öneri kartı** | keşif + senin onayın | Mevcut projede ajanların yazma alanı keşiften gelir ve **sen onaylamadan** yürürlüğe girmez; yollar `proje/` altında olmalı, projenin tamamı verilemez, projede karşılığı olmayan yol geri döner |
| **Baz çizgisi** | ajansız kontrol aşaması | Projenin testleri işe başlamadan koşar; kırmızıysa iş başlamaz (hangi hatanın bu işten geldiği ayırt edilemezdi) |
| **Önce kırmızı** | `beklenen: kirmizi` | Yeni test, kod yazılmadan önce başarısız olmalı; geçiyorsa isteneni yakalamıyordur ve onay kuruluna gitmeden yazara döner |
| **Test betiği** | kilit + tek izin | Yalın akışta onayladığın test komutu kilitli `kod/kovan-test.sh` betiğine yazılır; ajan kartındaki izinlere ek olarak yalnızca `bash kovan-test.sh` koşabilir. Betiği değiştirirse geri alınır ve ihlal kaydedilir; hükmü yine Kovan'ın kendi koşusu verir |
| **Projeye dokunmama** | kopya + yama | Verdiğin klasöre ve sürüm kontrolüne yazılmaz; sır taşıyabilecek dosyalar (`.env`, anahtar, sertifika) kopyalanmaz |
| **Proje haritası** | araçsız çağrı + proje belleği | Haritayı yazan ajana araç verilmez: dosyaları Kovan okur ve istemine koyar. Verdiğin klasöre yazılmaz, sır taşıyabilecek dosyalar okunmaz. Notlar isteme "bir model yazdı, kanıt değil" uyarısıyla girer ve kabul ölçütünün üstüne çıkamaz |
| **Hepsi yerel** | motor seçimi | Oylar ve onaylar dahil hiçbir çağrı buluta gitmez; yerel motor yoksa iş durur, Claude'a düşülmez |
| **Kurum LLM'inde araçlar** | Kovan'ın ajan döngüsü | Yollar çalışma dizinine hapsedilir (`..`, mutlak yol, sembolik bağ); Bash yalnızca kartın izinli kalıplarına uyan komutları çalıştırır, `$( )` reddedilir; API anahtarı istemde, günlükte, Bash'in ortamında ve Kovan'ın koşturduğu komutların (test komutu, teslimdeki deneme) ortamında yok |
| **Anahtarsız ortam** | motorlar + orkestratör | Kurum LLM'inin anahtarını taşıyan değişkenler (`KOVAN_LLM_ANAHTAR`, ayardaki `anahtar_degiskeni`) ajanın yazdığı kodu çalıştıran hiçbir sürece geçmez: Kovan'ın ajan döngüsündeki Bash, test komutu, teslimdeki deneme ve `claude` CLI'ını başlatan Claude ve Ollama motorları (hibrit kurulumda) |
| **Plan biçimi** | `kovan-plan` denetimi | Kalem kimlikleri, yazılımcı, bağımlılık ve döngü sistemce denetlenir; bozuk plan onay kuruluna gitmeden düzeltmeye döner |
| Süre, bütçe, tur | orkestratör | Takılan adım durdurulur; sınırda karar sana kalır |
| Önizleme yalıtımı | sandbox CSP | Ajanın yazdığı HTML, Kovan'a senin adına istek atamaz |
| Host ve köken denetimi | sunucu | Başka bir site localhost'taki Kovan'a istek atamaz, DNS rebinding işe yaramaz |

> Sınırlar halüsinasyonu **azaltır**, tek başına **engellemez**. Yakalayan şey doğrulamadır: başka bir modelin incelemesi, gerçekten çalışan test ve senin kararın.

### Veri ve klasörler

```
kovan/
├─ Baslat.command      çift tıkla (macOS)
├─ Baslat.cmd          çift tıkla (Windows)
├─ dagitim/            kurulumsuz Windows paketinin başlatıcısı ve BENİOKU'su (paketin içine girer)
├─ ci/                 Windows paketini üreten betik; başlatıcıyı ve paketi gerçek Windows'ta deneyen betikler (GitHub'ın Windows makinesinde koşar)
├─ Ollama-Kur.command  Qwen hibrit için tek tık kurulum (macOS)
├─ kovan.yaml          ayarlar: mod, yerel motor, paralel iş, ajan soruları, ortak karar
├─ ajanlar/            14 ajan kartı (12 ekip üyesi, Büyük Birader ve Haritacı)
├─ akislar/            is (Proje ile çalış), mini, standart, tam-yigin, proje
├─ ornekler/           proje-ornek: küçük, bilerek hatalı bir proje; reeskont-eski: kurgusal bir PL/SQL eski sistem (sınavın soru görevleri)
├─ sinav/              junior sınavı: görevler, Java taban projesi, belge
├─ sunucu/src/         Node.js + TypeScript sunucu ve orkestratör
├─ sunucu/test/        Vitest testleri
├─ arayuz/             Vite + React + TypeScript arayüz (derlenmiş hali arayuz/dist)
└─ calisma/            (git'te yok) fikirlerin çıktıları
   └─ F-001/
      ├─ belgeler/     brif, analiz, planlar, kalem notları, kararlar.md, onaylar.md, birader-defteri.md, gelisim-defteri.md  (_surumler/ eski sürümler)
      ├─ incelemeler/  her ONAY / DÜZELT / SORU kararı
      ├─ kod/          ÜRÜN: backend/  frontend/  testler/  adr/ (kilitli)  tasarim/  test-be.sh  test-fe.sh
      │                mevcut proje işinde: proje/ (çalışma kopyası)  kaynak/ (ekler, kilitli)
      ├─ cikti/        mevcut proje işinde: degisiklik.patch, OKU.md, degisiklik-notu.md, dosyalar/ (yamaya girmeyenler)
      ├─ gunluk/       her çağrının tam istemi, komutu ve ham çıktısı
      └─ .kovan/       fikir.json, adimlar.json, kararlar.json, plan.json, adr.json, gelisim.json, kilit kaydı, anlık kopya;
                       onaylar.json, birader.json, sohbet.json;
                       mevcut proje işinde is.json (onaylanan öneri kartı), yama.json, proje-asil/ (dokunulmamış kopya);
                       yalın akışta retro.json (işin retrosu; okunur hali belgeler/retro.md), dersler.json (bu işe yüklenen dersler);
                       harita.json (bu işe giren proje haritası; okunur hali belgeler/proje-haritasi.md)
   └─ .bellek/         proje belleği, proje başına bir klasör: onayladığın dersler (dersler.json; yalın akış),
                       proje haritası (harita.json) ve son harita koşusunun günlüğü (harita-gunluk.jsonl; dosya içeriği yazılmaz)
   └─ .cop/            silinen fikirler (F-004-20261119...); geri almak için klasörü calisma/ altına geri taşı ve Kovan'ı yeniden başlat
```

**Ürün nerede?** Fikir ekranında başlığın altında klasörün yolu yazar; **Kodu aç** düğmesi `kod/` klasörünü Finder'da (Windows'ta Explorer) açar. Ekranda **Dosyalar** panelinin **Kod** sekmesinde de dosyaları okuyabilirsin. Ürünü kendi deposuna almak için `kod/` altındaki `backend/`, `frontend/`, `testler/` ve `adr/` klasörlerini kopyala; `kaynak/` eski sistemin kopyasıdır, ürüne girmez. Mevcut proje işinde ürün `kod/` değil **yamadır**: `cikti/degisiklik.patch` (bkz. [Mevcut proje üzerinde iş](#mevcut-proje-üzerinde-iş-hata-özellik-entegrasyon)).

**Fikir silmek.** Fikir ekranında **Sil**: fikir listeden kalkar, klasörü `calisma/.cop/` altına taşınır (kalıcı silme yok). Çalışan fikir silinmez; önce **Durdur**. Silinen fikrin numarası yeniden kullanılmaz.

Her ajan çağrısı, test koşumu, soru ve karar `adimlar.json`'da bir kayıttır: aşama, tür, ajan, motor, model, tur, deneme, süre, token, maliyet, sonuç, özet ve ilgili dosya.

### Tasarım kararları

1. **Ajan = markdown kart.** Ekibi büyütmek için kod yazmak gerekmez, kart yazmak yeter.
2. **Sınırın çoğu sistemde.** Prompt ikna eder; araç kısıtı, izin kuralı, yazma alanı denetimi ve kilit zorlar.
3. **Doğrulama LLM'den bağımsız.** Testleri orkestratör çalıştırır; sonuç çıkış kodudur.
4. **Testler koddan önce ve kilitli.** "Bitti"nin tanımı yazılımcıdan önce sabitlenir.
5. **Üreten ≠ onaylayan.** Hibritte kodu Qwen yazar, Claude onaylar. Aynı modelin kendi hatasını görmesi zordur.
6. **Sormak varsaymaktan ucuz, ama sınırlı.** Pahalı belirsizlikte ajan sorar; küçük konuda "VARSAYIM:" yazıp devam eder. Soruyu önce ekip oylar; sana yalnızca anlaşamadıkları ya da senin vermen gereken kararlar gelir. Kararlar defterde birikir ve bağlayıcıdır.
7. **Kod, plandan sonra.** İş, bağımlılık sırasıyla küçük kalemlere bölünür; her kalemin kabul testi koddan önce yazılıp kilitlenir. Küçük ve net kalem, yerel modelin işini kolaylaştırır.
8. **Sonsuz döngü yok.** Tur sınırı ve kalıcı hata sana gider. Hibritte "Claude'a devret" bir kaçış kapısıdır.
9. **Geri dönüşte yeniden doğrulama.** Sonraki aşamalar baştan yazılmaz; testler ve kurul tekrar bakar.
10. **Tek makine.** localhost, JSON dosyaları, dosya sistemi. Kurulumu `Baslat.command` kadar basit.
11. **Sürüm toleransı.** `claude --help` okunur, desteklenmeyen bayrak gönderilmez.
12. **Abonelik yalıtımı.** Claude ajanlarında `ANTHROPIC_BASE_URL`/`ANTHROPIC_API_KEY` gibi yönlendirme değişkenleri temizlenir. Böylece yanlışlıkla API'ye ya da yerel modele gidilmez.

---

## Kararlar: önce ekip, gerekirse sen

Ajan bir karar veremediğinde ve yanlış bir varsayım işi boşa çıkaracaksa durur ve soru sorar. Soru her zaman aynı biçimde gelir:

- kısa bir **başlık** (ör. "Kişisel veri") ve tek başına anlaşılır **net bir soru**,
- **2-4 seçenek**, her birinin altında seçilirse ne olacağını anlatan bir açıklama,
- ajanın **önerdiği seçenek ilk sırada**, "Önerilen" rozetiyle,
- her zaman **kendi cevabını** yazabileceğin ya da seçimine not ekleyebileceğin bir alan,
- birden çok seçenek seçilebilecekse çoklu seçim.

**Ortak karar.** Soru önce sana değil, ekibe gider. Ürün Sahibi, Mimar ve Analist bağımsız oy verir; soruyu soranın önerisi de bir oydur. Hepsi aynı seçeneği seçerse karar ekibindir, sana sorulmaz ve deftere "ekip kararı, oybirliği" diye yazılır. Anlaşamazlarsa soru sana gelir: her seçeneğin yanında ona kimin oy verdiği, altında ekibin gerekçeleri durur.

```mermaid
sequenceDiagram
    autonumber
    participant A as Soran ajan
    participant E as Kurul (PO, TKM, ANLZ)
    participant K as Sen
    participant D as Karar defteri
    A->>E: kovan-soru bloğu ya da karar: SORU
    E->>E: bağımsız oylar (seçenek numarasıyla, tek cümle gerekçe)
    alt oybirliği
        E->>D: ekip kararı + oylar
    else anlaşamadılar ya da biri "sahibine bırak" dedi
        E->>K: soru kartı, seçeneklerin yanında oylar
        K->>D: senin kararın + ekibin oyları
    end
    D->>A: aynı adım yeniden: "Alınan kararlar" istemde
```

Bazı kararlar ekibin değildir. **Para ve bütçe, hukuki bir riski kabul etmek, geri dönüşü olmayan bir işlem, marka ya da iş stratejisi** gerektiren sorularda ajan `"insan": true` işaretler; bunlar oylanmadan doğrudan sana gelir. Kurul üyelerinden biri "bu karar sahibinin" derse (`insana_birak`), oy okunamazsa ya da aşamanın soru hakkı dolmuşsa da soru sana gelir. Varsayılan güvenli taraftır: emin olunamayan her durumda karar sende.

Ayarlar (`kovan.yaml`): `ortak_karar.kurul` (kimler oylar), `ortak_karar.kural` (`oybirligi` ya da `cogunluk`), `ortak_karar.acik`. Bir akışta kapatmak için akış dosyasına `ortak_karar: false` (Mini'de kapalı).

**İki kaynak:**
- **Üreten ajan**, işe başlamadan ya da iş sırasında sorar. Örnek: Ürün Sahibi brifi yazmadan önce arayüz dilini sorar; ekip oybirliğiyle "Türkçe" der.
- **Onaycı**, inceleme sırasında `"karar": "SORU"` verir. Örnek: Mevzuat, analizi incelerken kişisel veri toplanıp toplanmayacağını sorar; ekip bölünür, soru sana gelir.

**Karar defteri:** Kararlar `belgeler/kararlar.md` ve `.kovan/kararlar.json`'a yazılır: kimin karar verdiği (ekip ya da sen) ve oylar dahil. Sonraki bütün ajanların isteminde "Alınan kararlar" bölümü olarak yer alır; ortak kurallar bunları bağlayıcı sayar. Arayüzde "Kararlar" sekmesinde ve teslim özetinde ayrı ayrı görünür.

**Mevzuat yalnızca gerektiğinde.** Mevzuat ajanı ilk incelemesinde fikirde kişisel veri, ödeme, sektörel düzenleme gibi bir konu yoksa `"kapsam_disi": true` der; sonraki aşamalarda (`atlanabilir: true` olan yerlerde) çağrılmaz, zaman çizelgesinde "Kapsam dışı" notu düşer. Konu varsa normal inceler ve gerektiğinde sorar. Kapsam dışı demeden düzeltme istemeye devam ederse tur sınırında onu bu fikirde sen devreden çıkarabilirsin ([Bir aşamanın yaşam döngüsü](#bir-aşamanın-yaşam-döngüsü)). Küçük modeller kapsam dışı demeyi çoğu zaman beceremez: F-010'da (`qwen3:8b`) Mevzuat dokuz incelemenin dokuzunda kişisel veri olmayan bir hesaplama aracı için rıza metni istedi. Konunun olmadığını biliyorsan Mevzuat'ı fikri açarken çıkar.

**Sistem kararları** aynı kart düzeniyle gelir:

| Durum | Seçenekler (önerilen ilk) |
|---|---|
| Aşama sonu kapısı | her karar için Onaylıyorum · Değiştir (notla); mimari kararda seçeneklerden biri |
| Büyük Birader veto sınırı | Bir tur daha · Olduğu gibi kabul et · Durdur |
| Büyük Birader değerlendiremedi | Tekrar dene · Bu aşamada Büyük Birader olmadan devam et · Durdur |
| Teslim (insan kapısı) | Kabul ediyorum · Notumla geri gönder (hangi aşamaya) · Durdur |
| Tur sınırı | Bir tur daha (hibritte yerel aşamada önce: Bu aşamayı Claude'a devret) · Olduğu gibi kabul et · Durdur |
| Kalıcı hata | Tekrar dene · Claude'a devret (yerel aşamada) · Bu aşamayı atla · Durdur |
| Bütçe doldu | Bütçeyi artır ve devam et · Durdur |
| Yarıda kalan iş | Tekrar dene · Durdur |

![Teslim kararı: notla geri gönderme](docs/karar-karti.png)

**Analiz aşamalarında sen döngüdesin.** Analizdeki yanlış bir varsayım bütün işi boşa çıkarır; ekibin oybirliğiyle yanlış tarafı seçmesini en sondaki kabulde görmek geç olur. Bu yüzden Standart ve Tam yığın'da *Kapsam* ve *Analiz* aşamalarında iki ayar açık:

| Ayar (akış dosyasında, aşama başına) | Ne olur |
|---|---|
| `once_soru: true` | **Kontrol noktası.** Ajan belgeyi yazmadan önce işin sonucunu en çok değiştirecek 1-3 açık soruyu ve önemli varsayımlarını sana getirir (önce doküman-kod çelişkileri). Bu sorular oylanmaz. Cevaplarınla aynı aşama yeniden çalışır ve belge yazılır. Ajan soru sormazsa zaman çizelgesine not düşer |
| `is_kurali_sana: true` | Aşamanın geri kalanında ajanlar soruya `konu` yazar. **İş kuralı** soruları (doküman-kod farkı, hesap, yuvarlama, tarih, kapsam, hata davranışı, mevzuat yorumu) ekibe uğramadan sana gelir; **teknik** sorular (teknoloji, yapı, araç) önce ekipte oylanır. Konu yazılmamışsa soru sana gelir |

Bunlar her analiz aşamasına bir soru turu ekler: biraz daha uzun sürer ve biraz daha çok token harcar. Kapatmak için akış dosyasında ilgili satırları sil; Mini akışta kapalı.

**Seni darlamasınlar diye:** sorular önce ekipte çözülür; bir aşamada en fazla `en_fazla_soru_turu` (varsayılan 2) soru turu açılır. Hak dolunca ajanlara "VARSAYIM yaz, devam et" denir. Soruları tamamen kapatmak için `kovan.yaml`'da `ajan_sorulari: false`.

**Haberin olsun diye:** bir fikir seni beklediğinde sekme başlığı "(N) Kovan" olur; üst çubuktaki **Bildirim al** ile sekme arka plandayken masaüstü bildirimi gelir.

---

## Büyük Birader ve onay kapıları

Teslimde tek bir "kabul ediyorum" geç kalır: o noktada kapsam, analiz ve mimari çoktan kilitlenmiştir. Bu yüzden her aşama, onay kurulundan geçtikten sonra iki göze daha uğrar: önce işin tamamını gören Büyük Birader'e, sonra sana.

```mermaid
flowchart LR
    U["Üret"] --> D["Doğrula<br/>testler, onay kurulu"] --> BB{"Büyük Birader<br/>işin tamamı"}
    BB -->|"VETO (kanıtla)"| U
    BB -->|"UYGUN · DİKKAT"| K[["Senin kapın<br/>kararlar madde madde"]]
    K -->|"Değiştir + not"| U
    K -->|"hepsi onay"| T["Tamamla<br/>kilit, ADR"] --> S["Sonraki aşama"]
    K -.->|"Ajanla konuş"| K
```

### Büyük Birader
Adını 1984'ten alır ama son söz onda değil, sendedir. Ekipteki herkes yalnızca kendi aşamasının girdilerini görür; Büyük Birader **işin tamamını** görür: fikir, bütün belgeler, karar defteri, onayların, onay kurulunun incelemeleri, test sonuçları ve aşama aşama gidişat (tur sayıları, sınır ihlalleri, izin retleri). Ekranda petek şeridinin tepesindeki gözdür: rengi son hükmünü gösterir, bakışı o anki aşamaya döner, tıklayınca aşama aşama değerlendirmeleri açılır.

Aşamanın kendi içindeki kaliteye onay kurulu bakar; Büyük Birader aşamalar **arasına** bakar: kapsamdan sapma, alınmış bir kararla çelişki, girdide dayanağı olmayan iddia, karşılanamaz hale gelen kabul kriteri, yok sayılan güvenlik ya da mevzuat kararı.

| Hüküm | Ne olur |
|---|---|
| **Uygun** | Aşama senin kapına gelir (kapı yoksa ilerler). |
| **Dikkat** | Akışı durdurmaz. Uyarı tepede ve kapı kartında görünür. Sorun önceki, onaylanmış bir aşamadaysa hangi aşamaya geri göndermeni önerdiğini söyler; geri göndermek senin kararın. |
| **Veto** | Aşama, kanıtlı bulgularla yazarına geri döner. Onay kurulu yeniden bakmaz (onayları korunur); Büyük Birader yeniden bakar. Veto turu aşamanın tur hakkından yemez. |

Veto gücünün sınırları:
- **Kanıt ister.** Her veto bulgusu bir belgeye ya da aşamaya ve oradaki ifadeye dayanmalı. Kanıtsız veto sistemce Dikkat'e düşürülür ve aşama geri çevrilmez.
- **Senin kararını veto edemez.** "Alınan kararlar" bağlayıcıdır; yanlış bulursa Dikkat ile söyler.
- **Üslubu, biçimi, tercih farkını veto edemez;** onay kurulunun baktığı aşama içi ayrıntıyı yeniden tartışmaz.
- **Akışı kilitleyemez.** Bir aşamada en fazla `en_fazla_veto` (varsayılan 2) veto; sonrakinde karar sana gelir (bir tur daha, olduğu gibi kabul et, durdur). Değerlendirme alınamazsa da akış durmaz: tekrar dene ya da o aşamada onsuz devam et.
- **Hiçbir şeye yazamaz.** Araçları yalnızca okuma (`Read`, `Glob`, `Grep`); ajanlara talimat veremez, yalnızca hükmünü yazar.

Değerlendirmeleri `belgeler/birader-defteri.md` dosyasında birikir ve bir sonraki değerlendirmesine girer. Bir çağrısı her aşama turuna eklenir; Tam yığında üç kalemle kabaca 17-20 ek çağrı demektir. Claude'daki ucuz inceleme modeli (`claude_inceleme_modeli`) ona uygulanmaz. **Hepsi yerel** modunda yazarla aynı modelde koşar; "farklı model farklı hatayı yakalar" ilkesi yalnızca Hibrit'te tam işler.

Ayar: `kovan.yaml` → `buyuk_birader: { acik: true, en_fazla_veto: 2 }` (kısaca `buyuk_birader: false`). Bir akışta kapatmak için akış dosyasına `buyuk_birader: false` (Mini'de kapalı). Kartı: `ajanlar/buyuk-birader.md`.

### Onay kapıları
Kapı açık olan bir aşama bitince o aşamada **karara bağlananlar madde madde** önüne gelir. Her ajan belgesinin sonuna bir karar özeti yazar (`kovan-ozet`: ne karara bağlandı, neden, alternatifi neydi; varsayımlar ve kapsam maddeleri ayrı ayrı). Kart şöyle görünür:

- En üstte **Büyük Birader'in değerlendirmesi**.
- Her karar için **Onaylıyorum** ya da **Değiştir**. Not yazdığın madde değişiklik isteği sayılır.
- **Mimari kararlar seçenekleriyle** gelir: Mimar seçenekleri artısı ve eksisiyle hazırlar, birini önerir; **seçimi sen yaparsın**.
- Son madde **Belgenin geneli**: özette olmayan bir şeyi buradan istersin.

Hepsini onaylarsan aşama tamamlanır: kilitler ve mimari karar kayıtları (`adr/`) o anda yazılır, onayın `belgeler/onaylar.md` dosyasına geçer. Bir maddeyi değiştirirsen aynı aşama notlarınla yeniden çalışır; onay kurulu ve Büyük Birader yeniden bakar, kapı yeniden açılır. Senin istediğin tur, aşamanın tur hakkından yemez. Değiştirdiklerin karar defterine "senin kararın" olarak girer ve sonraki bütün ajanlar için bağlayıcıdır; onayladıkların deftere girmez (belgenin kendisinde durur), yoksa defter her isteme eklendiği için büyür.

Kapının hangi aşamalarda açılacağını fikri başlatırken seçersin; fikrin sayfasından sonradan değiştirebilirsin:

| Onay kapıları | Kapı nerede açılır |
|---|---|
| **Planlama aşamalarında** (varsayılan) | Kapsam, analiz, UX tasarım, teknik plan, teslim planı (akış dosyasında `kapi: true` olan aşamalar). Kod aşamaları kendi akar. |
| **Her aşamada** | Test ve kod aşamaları dahil her ajan aşaması. En çok söz, en çok bekleme. |
| **Yalnızca sonda** | Kapı yok; yalnızca ajanların soruları ve Kabul sana gelir. |

Ayrıca teknik planda `once_soru` açıktır: Mimar planı yazmadan **önce** en çok şeyi değiştiren 1-3 mimari seçimi sana getirir; planı senin cevabınla yazar.

Varsayılan: `kovan.yaml` → `katilim: planlama`.

### Ajanla konuşmak
Fikir çalışmıyorken (kapıda, durdurulmuşken ya da bittiğinde) fikrin sayfasındaki **Ajanlarla konuş** bölümünden, belgesi yazılmış herhangi bir aşamanın ajanına ya da Büyük Birader'e soru sorarsın: "Bunu neden böyle seçtin?", "Öbür yol neye mal olurdu?", "Bu iş nereye gidiyor?".

- Ajan belgesini (kod aşamasında ve Büyük Birader'de dosyaları da) okuyarak cevaplar. **Hiçbir şeyi değiştiremez**: yazma ve komut aracı yoktur.
- Cevap bir karar değildir. Vardığınız sonucu **Karara bağla** ile bir cümle olarak yazarsan deftere "senin kararın" olarak girer ve sonraki bütün ajanlar görür. Aşamanın o karara göre yeniden yazılmasını istiyorsan kapıda **Değiştir** dersin.
- Her soru bir model çağrısıdır: bütçeye ve zaman çizelgesine girer, yerel modelde dakikalar sürebilir. Aynı anda fikir başına tek soru.

---

## Derin planlama ve iş kalemleri

Kod, plan onaylanmadan başlamaz. Planlama aşamaları sırayla:

| Aşama | Kim | Ne üretir | Kim onaylar |
|---|---|---|---|
| Kapsam ve kabul paketi | PO | problem, kapsam içi/dışı, ölçülebilir kabul kriterleri (K1...) | – |
| Analiz belgesi | ANLZ | kurallar, uç durumlar, hata davranışı | PO (kapsam), TKM (uygulanabilirlik), KTST (uç durum ve kalite), UYUM (konu varsa) |
| UX tasarım (tam yığın) | UX | akışlar, tıklanabilir prototip, arayüz sözleşmesi | PO, ANLZ, UYUM (konu varsa) |
| Teknik plan | TKM | dosyalar, imzalar, kararlar, uygulama sırası | ANLZ, SCRT, UYUM (konu varsa) |
| Teslim planı | PJY | sıralı iş kalemleri ve bağımlılıklar, `kovan-plan` bloğu | sistem (plan biçimi), PO, TKM |
| Test senaryoları | KTST | her kaleme bağlı TS-ID'ler | PO, ANLZ |
| Test altyapısı | OTOM | test projesi ve `test-be.sh`/`test-fe.sh` (kilitlenir) | test koşumu, KTST |

Teslim planı onaylanınca **İş kalemleri** aşaması açılır: plandaki her kalem için, bağımlılık sırasıyla iki aşama oluşur.

| Kalem aşaması | Kim | Doğrulama |
|---|---|---|
| **P1 Kabul testi** | OTOM, yalnızca `testler/<taraf>/p1/` | Senaryo incelemesi (ANLZ), Kapsama (KTST); sonra kilitlenir |
| **P1 İş kalemi** | kalemin yazılımcısı (BE ya da FE, hibritte yerel Qwen) | Testler (bütün kalemlerin testleri birlikte: regresyon), Uygunluk (ANLZ), Kod incelemesi (TKM), Test incelemesi (KTST: testlere özel hile var mı), Güvenlik (SCRT), FE kaleminde UX |

Ardından **Birleştirme** (uçtan uca senaryolar ve bütün testler), **Teslim paketi** (PJY), **Kabul** (sen) ve **Gelişim önerileri** gelir. Arayüzde her kalemin hücreleri bir çerçevede durur; altında "İş kalemleri" tablosu (kalem, kapsam, yazılımcı, bağımlılık, kabul kriterleri, durum) ve "Sırada" satırı görünür.

![İş kalemleri: her kalem kendi çerçevesinde, altında plan tablosu](docs/kalemler.png)

`kovan-plan` bloğu (Proje Yöneticisi'nin belgesinin sonunda):

```yaml
- id: P1
  baslik: Sulama tarihi hesabı
  gelistirici: be-yazilimci
  bagimli: []
  kabul: [K1, K2]
  kapsam: backend/src/sulama.ts içindeki sonrakiSulama(sonSulama, aralikGun)
- id: P2
  baslik: Bugün sulanacaklar listesi
  gelistirici: be-yazilimci
  bagimli: [P1]
  kabul: [K3]
  kapsam: backend/src/liste.ts içindeki bugunSulanacaklar(bitkiler, bugun)
```

Teslimde bir kaleme geri gönderirsen yalnızca o kalem yeniden çalışır, sonrakiler yeniden doğrulanır. Teslim planına geri gönderirsen kalemler yeni plandan açılır; değişmeyen kalemler yeniden yazılmaz.

### Mimari karar kayıtları (ADR)

Standart ve tam yığın akışlarında Mimar, teknik planda önemli her kararı bir ADR olarak yazar: bağlam, **en az iki seçenek** (her birinin artısı ve eksisi), karar, rakamlı gerekçe, sonuçlar ve ilgili kurallar (E3, P2).

```
Teknik plan ── ```kovan-adr bloğu
   │
   ├─ Sistem denetimi "ADR biçimi" (makine; onay kurulundan önce)
   │    iki seçenek yok, karar bir seçeneğin adı değil, zorunlu alan eksik → mimara geri döner
   │
   ├─ Onay kurulu (Analist, MSA, Güvenlik...)
   │
   └─ Onaydan sonra: kod/adr/ADR-001-....md + adr/README.md (dizin) → KİLİTLİ
         yazılımcılar istemlerinde "MİMARİ KARARLAR adr/ altında" görür, değiştiremez
         kod incelemesinde Mimar koda ADR'lere göre bakar; aykırı kod DÜZELT'tir
```

| Akış | Kural |
|---|---|
| Standart, Tam yığın | En az 1 ADR |
| Mini | Teknik plan yok, ADR yok |

ADR'ler fikir ekranında **ADR** sekmesinde, seçilen seçenek işaretli olarak görünür. Teknik plan yeniden çalışırsa (geri gönderme, yeni sürüm) kilit kalkar ve `adr/` yeniden yazılır. Alanlar: `calisma_bicimi`, `veri`, `performans`, `hata`, `guvenlik`, `entegrasyon`, `test`, `diger`. Akış dosyasında: `- adr: { en_az: 2, zorunlu: [calisma_bicimi] }`.

---

## Gelişim önerileri ve yeni sürüm

Kabulünden sonra Ürün Sahibi ürünü kullanıcı gözüyle değerlendirir ve 2-5 gelişim önerisi getirir (ne değişir, kullanıcı ne kazanır, efor, öncelik). Bunları ekip oylamaz; ürünün yönü senin kararın. Her öneri sana ayrı bir kart olarak gelir:

- **Evet, sonraki sürüme al**
- **Değiştirerek al**: notuna yazdığın biçimde alınır
- **Şimdilik hayır**: defterde kalır; PO yeni bir gerekçe olmadan yeniden getirmez
- **Hayır, bir daha önerme**

Kararların **gelişim defterine** (`belgeler/gelisim-defteri.md`) yazılır. Kabul ettiklerin varsa fikrin sayfasında yeni sürümün metni hazır gelir; düzenleyip **2. sürümü başlat** dersin. Yeni sürüm önceki sürümün kodunu, kararlarını ve gelişim defterini devralır, aynı derin akıştan geçer; kalemleri eski testlerle çakışmasın diye `v2-p1` gibi adlanır, eski testler regresyon olarak koşmaya devam eder. Kartları o an değerlendirmek istemezsen "Şimdi değerlendirmeyeceğim" ile geçebilirsin.

![Gelişim önerileri: her biri için "olmalı mı?"](docs/gelisim-kartlari.png)

---

## Proje ile çalış: iş kartı, test, kod

Kovan'ın yalın akışı. Projeni (ya da boş bir projeyi) ve isteğini verirsin; iş üç ajan çağrısı ve iki kapıyla biter. Onay kurulu, oylama ve Büyük Birader yoktur: **hakem testlerdir**.

```
istek + proje (ya da boş proje)
   │
   ▼
İŞ KARTI      ajan projeyi okur (salt okunur) ve işi karta çevirir:
   │          tür · kabul ölçütleri · yazma alanı · test alanı
   ▼
KAPI 1        kartı sen onaylarsın, test komutunu sen verirsin
   │          (ölçüt ya da alan yanlışsa notunla yeniden yazılır)
   ▼
BAZ ÇİZGİSİ   projenin testleri işe başlamadan yeşil mi (kod koşar; boş projede atlanır)
   │
   ▼
KABUL TESTİ   ölçütler teste çevrilir, kilitlenir (SHA-256); önce KIRMIZI görülür
   │
   ▼
KOD           kilitli testler ve projenin testleri yeşil olana kadar
   │    ▲     kırmızıysa: BEKLENEN / GÖRÜLEN / KAPSAM ve denenenlerle yeniden
   │    └──   çıkış: 3 tur ya da aynı hata iki tur üst üste → sana gelir
   │          (yazılımcı "test hatalı" dediyse: Kabul testine geri gönder)
   ▼
KANIT PAKETİ  kodla derlenir: iş kartı, değişen dosyalar, denetim sonuçları, ajanın notu
   │
   ▼
KAPI 2        yamayı ve kanıtı incelersin: kabul ya da notunla geri gönder
```

İstek yalnızca bir soruysa yol kısalır: iş kartı, test ve kod yoktur; atıflı cevap doğrudan kabulüne gelir ([Soru](#soru-kod-istemeyen-istek)).

### Onay kurullu akışlardan farkı

| | Onay kurullu proje akışı | Proje ile çalış |
|---|---|---|
| Küçük bir işte ajan çağrısı (deneme motoru) | 11; Büyük Birader açıkken 15 | 3 |
| Hakem | onay kurulu ve testler | testler ve sistem denetimleri |
| "Bitti" tanımı | belgelere dağılmış | iş kartındaki kabul ölçütleri; sen onaylarsın |
| Kırmızı testte geri bildirim | test çıktısının sonu | beklenen, görülen, kapsam ve denenenler |
| Döngünün çıkışı | tur sınırı | tur sınırı ya da aynı hata iki kez |
| Değişiklik notu | ajan yazar | kayıtlardan kodla derlenir |
| Sana gelinen yer | öneri kartı, kapılar, kabul | iş kartı ve kabul |

### İş kartı

İş kartı işin sözleşmesidir ve **tek doğruluk kaynağıdır**: onayladığın kabul ölçütleri her aşamanın istemine aynen girer.

| Alan | Ne |
|---|---|
| Tür | Hata düzeltme, yeni özellik ya da entegrasyon. İstek yalnızca bir soruysa kart yazılmaz ([Soru](#soru-kod-istemeyen-istek)) |
| Kabul ölçütleri | İşin bittiğini gösteren, her biri test edilebilir tek cümle; liste, en çok 12. Kabul testleri bunlardan yazılır |
| Test komutu | Sen onaylarsın ya da yazarsın; ajan çıktısından komut alınıp koşturulmaz. Kovan komutu kilitli bir betiğe (`kod/kovan-test.sh`) yazar; ajan testleri onunla kendisi koşup sonucu görebilir (betik son satırda çıkış kodunu yazar) |
| Yazma alanı | Ajanların dokunabileceği tek yer. İş tek taraftadır (BE ya da FE) |
| Test alanı | Kabul testlerinin yazılıp kilitlendiği klasör |
| Deneme komutu | İsteğe bağlı. İş bir komutla çalıştırılabiliyorsa (komut satırı aracı, `main`) ajan önerir, sen onaylar ya da "Deneme komutu yok" dersin; teslimde işi onunla denersin ([Teslimde dene](#teslimde-dene)). Ajan önermediyse sorulmaz; komutu teslimde yazabilirsin |

Ölçütleri ya da yazma alanını onaylamazsan notunu yazarsın; iş kartı notunla yeniden yazılır ve iş kart onaylanmadan başlamaz. İsteği ne kadar kesin yazarsan kart o kadar doğru çıkar.

### Döngü ve çıkışlar

- **Önce kırmızı.** Kabul testi bugünkü kodda başarısız olmak zorundadır; yeşilse isteneni yakalamıyordur ve geri döner. Test kendi hatası yüzünden yüklenemiyorsa (test dosyasında sözdizimi hatası, `node:test`'ten `expect` gibi kütüphanede olmayan bir ad, kurulu olmayan paket) kırmızı geçersizdir: test kilitlenmez, hatayla birlikte yazarına döner. Üretim kodundaki eksik (dosya ya da ad henüz yok) beklenen kırmızıdır.
- **Kısa ve yapılı geri bildirim.** Kırmızı testte yazılımcıya çıktının tamamı değil, başarısız testler ve hata satırları gider: `BEKLENEN`, `GÖRÜLEN`, `KAPSAM`. Fırlatılan hata (`SyntaxError`, `TypeError` ...) yeriyle birlikte gider (dosya:satır, kaynak satırı). Tam çıktı fikir klasöründe (`gunluk/`) durur.
- **Denenenler.** Her başarısız tur `.kovan/denenenler.json` dosyasına yazılır ve sonraki turun istemine girer; ajan aynı yolu yinelemesin diye.
- **Aynı hata iki kez.** Hata art arda iki turda aynıysa (süre, satır numarası ve geçici yollar sayılmaz) ajan ilerlemiyordur: döngü tur sınırını beklemeden durur ve denenenlerle birlikte sana gelir. Hata yalnızca denetimlerin bulgusundan tanınır; ajanın o turdaki sınır ihlali ya da izin reddi notları hesaba girmez.
- **Kilitli test yüklenemiyor.** Kod aşamasında kilitli kabul testi kendi hatasıyla yüklenemiyorsa (kilitlenirken görünmemiş olabilir: üretim dosyası o gün yoktu) yazılımcı bunu düzeltemez. Döngü tur harcamadan durur; önerilen seçenek **Kabul testine geri gönder**'dir.
- **Kilitlenirken kırmızı değildi.** "Önce kırmızı" takımın kırmızı olduğuna bakar, tek tek teste değil. Kod aşamasında kırmızı olan bir test, kabul testi kilitlenirken görülen kırmızılar arasında yoksa bulguda ayrıca gösterilir: ya değişiklik korunan bir davranışı bozmuştur ya da testin beklentisi hatalıdır. Kilitlenirken testler tek tek koşamadıysa (derleme ya da yükleme hatası) bu işaret verilmez.
- **Test şüphesi ve kabul testine dönüş.** Yazılımcı kilitli testi değiştiremez; testin hatalı olduğunu düşünüyorsa gerekçesiyle bildirir. Bu bildirim varsa "aynı hata iki kez" (ya da tur sınırı) durağında **Kabul testine geri gönder** seçeneği gelir. Notunu yazarsın; test, notun ve yazılımcının bildirimiyle düzeltilir ve yeniden kilitlenir. Yazılan kod korunur, yalnızca testler yeniden koşar. Kilit yalnızca senin kararınla açılır.
- **Tur sınırı.** Her aşamada 3 tur.

### Kanıt paketi

Kabul kapısında yamanın yanında `cikti/degisiklik-notu.md` gelir. Bu notu ajan yazmaz; kayıtlardan derlenir: istek, iş kartı, değişen dosyalar, her denetimin son sonucu (baz çizgisi, önce kırmızı, bütün testler), son yeşil koşuda geçen testlerin adları, tur sayıları, ajanın kendi notu, denenip işe yaramayanlar ve harcanan çağrı ile token. Amaç, senin inceleme süreni kısaltmak. Yamanın kendisi teslim özetinin altındaki **Değişiklikler** bölümünde satır satır görünür ([Değişiklikleri ekranda görmek](#değişiklikleri-ekranda-görmek)).

Teslim özeti neyi kabul ettiğini ve çalıştığının kanıtını yan yana gösterir: her kabul ölçütünün altında onu sınayan test. Kabul testi ajanı her testin adını ölçütün etiketiyle başlatır (1. ölçüt `K1`, 2. ölçüt `K2` …); Kovan son yeşil koşuda geçen testleri bu etiketle ölçütlere bağlar.

| Teslim özetinde | Anlamı |
|---|---|
| `✔ K2 kalan kuruş son taksite eklenir` | Bu ölçütü sınayan test son yeşil koşuda geçti |
| `✔ kilitli testte (proje/test/...:12); son koşu yeşil` | Koşucu test adlarını yazmıyor (Maven, Gradle); etiket kilitli test dosyasında bulundu ve bütün testler yeşil |
| `— bu ölçütü sınayan test bulunamadı` | Bu ölçütün etiketini taşıyan test yok. Kabul etmeden önce bak: ölçüt test edilmemiş olabilir |
| Ölçüte bağlanmamış geçen testler | Etiketsiz testler: projenin mevcut testleri ya da ajanın ek testleri |

Hiçbir test etiketli değilse (eski kayıtlar, etiketi yazmayan model) ölçütler ve geçen testler eskisi gibi ayrı ayrı listelenir ve eşlenemediği yazılır. Kanıt paketinde aynı eşleme "Kabul ölçütleri ve kanıtları" tablosudur.

### Teslimde dene

Testler işin doğru olduğunu gösterir, çalıştığını görmeni sağlamaz. Kabul kapısında, teslim özetinin altında **Dene** bölümü vardır. Girdini yazarsın, Kovan deneme komutunu koşar, çıktıyı görürsün.

```
Komut   node cli.mjs                                    [Değiştir]
Girdi   merhaba   dünya                                 (stdin'e gider)
        [Çalıştır]
Sonuç   Çıkış kodu 0 · 0,1 sn
        2
```

- **Komut senin onayından gelir.** İş kartında onayladığın ya da teslimde yazdığın tek satırlık komut koşar. Teslimde değiştirmek karar defterine geçer. İstek yalnızca girdiyi taşır; içinde bir komut olsa da yok sayılır.
- **Girdi stdin'e gider.** Komut satırına karışmaz.
- **Geçici kopyada koşar.** Yamalı proje her denemede yeniden kopyalanır (bağımlılık klasörleri bağlanır) ve deneme bitince silinir. Projene, çalışma kopyasına ve yamaya dokunmaz.
- **Sınırlar:**
  - Süre: 30 sn.
  - Çıktı: 64.000 karakter.
  - Girdi: 20.000 karakter.
  - Aynı anda tek deneme.
  - Yalnızca kabul kapısında açıktır.
- **Ortamında anahtar yok.** Test komutu gibi, Kovan'ın ortamındaki API anahtarı değişkenleri silinmiş olarak koşar.
- **Kanıt paketine yazılır.** Her deneme (komut, girdi, çıktı, çıkış kodu) "Senin denemelerin" bölümüne eklenir. Deneme komutu var ama denemeden kabul ettiysen orada "teslimde denenmedi" yazar. Deneme kabulü engellemez.

İş yalnızca bir modülse (çalıştırılacak giriş noktası yoksa) testler ve ölçüt ↔ test eşlemesi kanıttır. Çalıştırıp görmek istiyorsan bunu isteğe yaz: "kelime sayan bir komut satırı aracı yaz: `node say.mjs` stdin'deki metnin kelime sayısını yazsın". Kart bunu kabul ölçütü ve deneme komutu yapar.

### Retro ve dersler

Bir işte öğrenilen şey sonraki işe taşınmazsa aynı takılma yeniden yaşanır. İş teslim kapısına geldiğinde Kovan bir **retro** derler ve teslim ekranında **Bu işten çıkan dersler** bölümünü gösterir.

- **Retroyu Kovan yazar, model değil.** Kayıtlardan derlenir (`belgeler/retro.md`): kırmızı kalan turlar, üst üste gelen aynı hata, sınır ihlalleri, senin notların, ilk turda geçen aşamalar.
- **Notların ders adayı olur.** Geri gönderirken ya da bir durakta yazdığın her not bir adaydır. Metnini tek cümlelik bir kurala çevirip kabul eder ya da atarsın. Kendi dersini de yazabilirsin.
- **Karar yalnızca senindir.** Karar vermediğin aday hiçbir yere yazılmaz; ajan ders öneremez ve kabul edemez.
- **Kabul edilen ders proje belleğine girer** ve aynı klasörle başlattığın sonraki işlerde her aşamanın istemine "Proje dersleri" olarak konur. Bir ders iş kartındaki kabul ölçütüyle çelişirse ölçüt geçerlidir.
- **Başlamış iş değişmez.** Bir işe yüklenen dersler ilk istemde alınır ve iş bitene kadar aynı kalır; retroda "yüklenen dersler" olarak görünür.
- **Geri alınır.** Kabul ettiğin dersi geri alabilir, "Bu projenin dersleri" altından herhangi bir dersi silebilirsin.
- **Sınırlar:** ders en fazla 300 karakter; proje başına 40 ders; isteme en yeni dersler girer (toplam 2.000 karakter).
- **Nerede durur:** `calisma/.bellek/` altında, proje başına bir klasörde. Verdiğin proje klasörüne yazılmaz, repoya girmez.

Soru işinde de retro yazılır. Boş projeyle başlayan işte retro yazılır ama ders taşınmaz: bağlanacağı bir proje klasörü yoktur.

### Proje haritası

Her iş projeyi baştan keşfetmesin diye proje **bir kez, baştan sona** okunur ve haritası çıkarılır. **Yeni fikir** ekranında proje klasörünü seçince **Proje haritası** bölümü görünür.

```
proje klasörü ─▶ Kovan dosyaları gezer ─▶ model her dosyayı okur, ─▶ harita ─▶ bu projedeki
                 (sır, ikili ve bağımlılık    kısa bir not yazar       (proje      işlerin istemi
                  klasörleri okunmaz)         (uzun dosya bölüm bölüm)  belleği)
```

| Kim | Ne yapar |
|---|---|
| Sen | Klasörü seçer, **Haritayı çıkar**'a basarsın; istersen **Durdur** |
| Kovan | Dosyaları gezer ve okur, içeriği modele verir, notları saklar; neyi neden okumadığını söyler |
| Haritacı (model) | Her dosya için üç satır yazar: ne işe yarar, ne sunar, neyi kullanır. Sonunda projeye genel bir bakış |
| Sonraki işler | İstemlerinde **Proje haritası** bölümünü görür: genel bakış ve dosya notları |

- **Bütün proje okunur, dosya dosya.** Küçük dosyalar paketlenir (çağrı başına en fazla 8 dosya ya da 24.000 karakter). Uzun dosya satır sınırlarından bölümlere ayrılır; bölümlerin notları tek notta birleştirilir. Küçük bir yerel modelin bağlamına sığsın diye tek çağrıya bundan fazlası konmaz.
- **Bir kez.** Her not dosyanın içeriğine bağlıdır. **Haritayı güncelle** yalnızca yeni ve değişen dosyaları okur; silinen dosyanın notu düşer. Değişiklik yoksa model hiç çağrılmaz.
- **Yarıda kalırsa kaybolmaz.** Notlar her çağrıdan sonra saklanır. Durdurursan, model hata verirse ya da Kovan kapanırsa yeniden başlattığında kaldığı yerden sürer. Art arda üç çağrı başarısız olursa koşu kendiliğinden durur.
- **İşe nasıl girer.** Aynı klasörle başlattığın işin ilk isteminde sabitlenir (`belgeler/proje-haritasi.md`) ve iş bitene kadar değişmez. Yalnızca dosyası haritadan beri değişmemiş notlar girer. Büyük projede hepsi sığmazsa isteğe en yakın dosyaların notları ve kalanların klasör sayımı girer (9.000 karakter).
- **Not kanıt değildir.** Notları bir model yazar, yanılabilir. İstemde de böyle yazar: ajan dosyayı değiştirmeden önce açıp okur, atıfı dosyanın kendisine verir. Harita kabul ölçütünün ve senin kararlarının üstüne çıkamaz.
- **Ekranda.** İş sayfasında **Harita** kutusu (işe kaç dosya notu girdi), **Proje** sekmesinde açtığın dosyanın notu, **Belgeler**'de Proje haritası. Yeni fikir ekranında **Haritayı gör** bütün notları listeler.
- **Kim yazar.** `ajanlar/haritaci.md`. Hepsi yerel'de yerel ya da kurum modeli; Hepsi Claude'da Claude (varsayılan `haiku`); Hibrit'te kartın motoru (varsayılan Claude; **Ajanlar** ekranından değiştirilir). Panel kimin yazacağını gösterir; dosyaların içeriği bu makineden çıkacaksa başlamadan önce sorar.
- **Sınırlar.** Haritacı'ya araç verilmez: dosyaları Kovan okur ve istemine koyar. Verdiğin klasöre yazılmaz. `.env`, anahtar ve sertifika gibi sır taşıyabilecek dosyalar okunmaz. Harita `calisma/.bellek/` altında durur, repoya girmez; koşunun günlüğüne dosya içeriği yazılmaz.
- **Okunmayanlar.** `.git`, `node_modules`, `target` gibi klasörler; sembolik bağlar; ikili dosyalar; kilit dosyaları, sıkıştırılmış kod, `.map`, `.snap`, `.svg`; 20 MB'tan büyük dosyalar. Veri dosyalarının (`.csv`, `.tsv`, `.jsonl`, `.log`) yalnızca başı okunur. En fazla 5.000 dosya ve 200 MB; daha büyük projede işin geçtiği modülün klasörünü ver.
- **Ne kadar sürer.** Panel başlamadan yaklaşık çağrı sayısını gösterir. Çağrılar sırayla yapılır; aynı anda tek harita koşusu vardır. Koşu arka plandadır: sayfayı kapatsan da sürer.

Boş projede harita yoktur. Onay kurullu mevcut proje işinde de aynı bölüm isteme girer.

### Boş projeyle başlamak

Klasör vermeden de başlayabilirsin: **Boş projeyle başla**. Küçük bir servis, modül ya da betik sıfırdan yazılır.

- Baz çizgisi atlanır (koşacak test yok); atıf aranmaz (okunacak kod yok).
- Yazma alanı projenin tamamı olabilir.
- Test komutunu iş kartında sen yazarsın (ör. `node --test`).
- Sonuç yine yamadır; yeni, boş bir klasörde uygularsın.

### Soru: kod istemeyen istek

İstek yalnızca bir soruysa ("bu hesap hangi formülle yapılıyor?") ajan iş kartı yazmaz: cevabı koda atıflarıyla yazar ve işi soru olarak işaretler (`tur: soru`).

- **Tek ajan çağrısı.** İş kartı durağı, baz çizgisi, kabul testi ve kod aşamaları koşmaz.
- **Atıflar yine denetlenir.** Uydurma atıf sana gelmeden ajana geri döner.
- **Tek kapı cevabın kabulüdür.** Kabul edersin ya da notunla geri gönderirsin. "Bu soru değil, düzelt" dersen iş kartı yeniden yazılır ve akış test ve kodla sürer.
- **Hiçbir şey yürürlüğe girmez.** Yazma alanı ve test komutu yoktur; yama çıkmaz. Cevap `belgeler/kesif.md` dosyasındadır.
- **Yalnızca bu akışta.** Onay kurullu proje akışında soru türü yoktur.

### Korunan sınırlar

Yalın akış kurulu kaldırır, sınırları kaldırmaz. Verdiğin klasöre ve sürüm kontrolüne yazılmaz, çıktı yalnızca yamadır; yazma alanı ve kilitli testler orkestratörde denetlenir; araçlarda yol hapsi ve Bash izin kalıpları aynıdır; sır taşıyabilecek dosyalar kopyalanmaz. Tek ek izin, onayladığın test komutunu taşıyan kilitli betiği koşmaktır (`bash kovan-test.sh`). Teslimdeki deneme ajana izin vermez: onayladığın komutu Kovan, senin isteğinle, geçici bir kopyada ve anahtarsız ortamda koşar. Ayrıntı: [Sınır modeli](#sınır-modeli-katmanlı-savunma).

Dersler de aynı kurala uyar: ajan ders öneremez ve kabul edemez; proje belleği verdiğin klasöre değil Kovan'ın çalışma klasörüne yazılır; ders kabul ölçütünün üstüne çıkamaz.

### Bilinen sınırlar

- **Gerçek modelle bir kez ölçüldü:** [junior sınavının](#junior-sınavı) 14 görevi, üçer deneme, Claude ile; 42 denemenin 41'i geçti (ayrıntı `sinav/BENIOKU.md`, "Tam ölçüm"). Yerel ve kurum modeliyle denenmedi; onay kurullu akışla karşılaştırılmadı. Sınav bu model için kolay kaldı: sonradan eklenen 5 zor görev de ilk turda geçti. Bu Mac'teki yerel `qwen3:8b` ile 4 kolay görevin hiçbiri geçmedi; dördü de iş kartı aşamasında takıldı. Aynı görevlerin dördü de en küçük Claude modeli (Haiku) ile ilk turda geçti; Haiku 5 zor görevi de geçti. Kurumun modeliyle sonuç bilinmiyor.
- **Yanlış kilitli testi sen çözersin.** Test ajanı yanlış bir beklenti kilitlerse (ölçümde bir kez görüldü) döngü iki turda sana çıkar ve testi "Kabul testine geri gönder" ile düzelttirirsin. Kimin haklı olduğuna (test mi, kod mu) Kovan karar vermez; kanıtı önüne koyar.
- **Kabul testine dönüş ve "kilitlenirken kırmızı değildi" işareti gerçek modelle sınanmadı.** İkisi de yalnızca kırmızı bir turda devreye girer; düzeltmelerden sonraki küçük ölçümde (8 deneme, hepsi geçti) kırmızı tur olmadı. Deneme motoru ve betikli testlerle sınandılar. Soru yolu ve çıkış kodunu yazan test betiği o ölçümde çalıştı (ayrıntı `sinav/BENIOKU.md`).
- **Soru cevabının hakemi yalnızca atıf denetimidir.** Atıfın gerçek satıra gittiği sınanır; iddianın doğru olduğu sınanmaz.
- **Kod ve güvenlik incelemesi yok.** Hakem testlerdir; yamayı sen incelersin.
- **Teslimde dene yalnızca kısa komutlar içindir.** Port açan servisler (web sunucusu) ve HTML önizleme yalın akışta henüz yok. Modül işinde deneme betiği yazılmaz. Dene ve ölçüt ↔ test eşlemesi yalnızca deneme motoru ve betikli testlerle sınandı; modelin test adlarına etiketi yazıp yazmadığı ölçülmedi. Geçici kopya büyük projede yavaş olabilir; ölçülmedi.
- **Değişiklikler yalnızca teslimde görünür.** Ajan yazarken ya da bir durakta canlı fark yok; satır içinde (kelime düzeyinde) vurgu ve eski ile yeninin yan yana görünümü yok. Yalnızca betikli testlerle ve deneme motoruyla ekranda sınandı.
- **İş tek taraftadır** ve birimlere bölünmez; büyük iş için işi kendin böl.
- **Proje haritası gerçek modelle denenmedi.** Yalnızca deneme motoru ve betikli testlerle sınandı. Küçük bir modelin notları istenen biçimde yazıp yazmadığı, notların işi gerçekten kısalttığı ve büyük projede haritanın ne kadar sürdüğü ölçülmedi. Çağrılar sırayla yapılır. Harita dosya notlarından ibarettir: çağrı zinciri ya da bağımlılık grafiği çıkarılmaz. Değişen dosyanın notu, haritayı güncelleyene kadar işe girmez.
- **Dersler yalnızca senin notlarından çıkar.** Kovan takılmaları retroda listeler ama onlardan ders cümlesi yazmaz; modelin önerdiği ders adayı yok. Dersin sonraki işi gerçekten iyileştirdiği ölçülmedi; aynı sorunun yinelendiğini sayan bir sayaç da yok. Yalnızca deneme motoru ve testlerle sınandı.

### Örnekle dene

**Yeni fikir → "Örnekle doldur: Taksit planında kalan kuruş"** (mevcut proje) ya da **"Merhaba dünya servisi (boş proje)"** → Mod **Deneme**. Deneme motoru boş projede isteğe bakmadan küçük bir merhaba modülü yazar; akışı ve kapıları görmek içindir.

### Gizlilik: hangi modda ne makineden çıkar
| Mod | Kaynak kod ve belgeler | Not |
|---|---|---|
| Deneme | hiçbir yere gitmez | gerçek ajan çalışmaz; akışı görmek için |
| **Hepsi yerel** | bu makinede kalır | bütün ajanlar (analiz, onay, oy dahil) yerel modelde; yerel motor yoksa iş durur, buluta düşülmez |
| Hibrit | analiz ve onay ajanları üzerinden Claude'a gider | kodu yerel model yazar |
| Hepsi Claude | Claude'a gider | |

[Proje haritası](#proje-haritası) da aynı kurala uyar ve daha geniştir: haritayı çıkarırken okunan **bütün dosyaların** içeriği notları yazan modele gider (Hibrit'te varsayılan Claude). Panel kimin yazacağını gösterir ve içerik bu makineden çıkacaksa başlamadan önce sorar.

Kurum içi bir sistemse önce kurumunun politikasına bak. Buluta gitmemesi gerekiyorsa Hepsi yerel'i kullan (kurumun kendi LLM'i varsa bkz. [Kurum içi LLM ile çalıştırmak](#kurum-içi-llm-ile-çalıştırmak)) ya da adları ve verileri anonimleştirilmiş bir kopyayla çalış. Hepsi yerel daha yavaştır ve yerel model analizde Claude kadar güçlü değildir; daha çok düzeltme turu ve daha çok soru bekle.

---

## Mevcut proje üzerinde iş: hata, özellik, entegrasyon

Bir ürün teslim edilince iş bitmez: canlıdan hata gelir, yeni özellik istenir, başka bir ekibin sistemine bağlanmak gerekir. Bu başlangıçta Kovan'a sıfırdan ürün yazdırmazsın; **var olan projenin üzerinde bir iş** yaptırırsın. Proje Kovan'ın ürettiği bir şey olmak zorunda değil: bu makinede klasörü olan her proje olur.

```mermaid
flowchart TB
    subgraph G0 ["Sen verirsin"]
        direction LR
        Y(["Proje klasörü"]) ~~~ I(["İstek"]) ~~~ E(["Ekler: sözleşme,<br/>hata detayı, test senaryosu"])
    end
    G0 --> K["Keşif<br/>MSA, salt okunur, koda atıflı"] --> O[["Öneri kartı<br/>tür, boyut, test komutu, yazma alanı: sen onaylarsın"]] --> B["Baz çizgisi<br/>projenin testleri yeşil mi"]
    B --> KU["Küçük<br/>kıran test (önce kırmızı, kilitli) → düzeltme"]
    B --> OR["Orta<br/>fark analizi → teslim planı → kalemler → birleştirme"]
    B --> BU["Büyük<br/>orta + teknik plan, ADR, (arayüz varsa) UX"]
    KU --> D["Değişiklik notu"]
    OR --> D
    BU --> D
    D --> KA[["Kabul<br/>sen"]] --> P(["Yama: cikti/degisiklik.patch"])
```

### Ne verirsin
Yeni fikirde **Mevcut proje üzerinde iş**'i seç:
- **Proje klasörü**: projenin bu makinedeki kökü (`pom.xml`, `build.gradle` ya da `package.json`'ın olduğu yer). **Klasör seç** ile de verebilirsin.
- **İstek**: ne yapılsın. Hatada: ne bekleniyordu, ne oldu, nasıl yeniden üretilir. Entegrasyonda: hangi sistemle, hangi işlem için.
- **Ekler** (isteğe bağlı): entegrasyon sözleşmesi (OpenAPI, WSDL, tablo ya da dosya biçimi, örnek istek ve cevap), hata detayı ve log, test senaryoları, analiz notu. Ekler `kod/kaynak/` altına alınır ve kilitlenir; ajanlar okur, atıf verir, değiştiremez.

Akış, tür ya da boyut seçmezsin; onu keşif önerir.

Kovan projenin **birebir kopyası** üzerinde çalışır (kodlama çevirisi yapılmaz); verdiğin klasöre ve sürüm kontrolüne dokunmaz. `.git`, `node_modules`, `target`, `build` gibi klasörler ve sır taşıyabilecek dosyalar (`.env`, `.pem`, `.key`, `.jks`...) kopyalanmaz. Sınır: 5.000 dosya, toplam 200 MB (derleme çıktıları ve bağımlılıklar sayılmaz).

### Öneri kartı
Keşif (Mevcut Sistem Analisti, salt okunur) isteği ve ekleri okur, projede işin geçtiği yeri bulur ve bunu `proje/<dosya>:<satır>` atıflarıyla yazar; sistem her atfı denetler. Belgenin sonunda iş önerisi vardır. Onay kurulundan geçince öneri sana **tek bir kart** olarak gelir:

| Soru | Ne belirler |
|---|---|
| **İş türü**: hata düzeltme, yeni özellik, entegrasyon | Ajanlara giden yönergeyi. Hatada kök neden ve en küçük değişiklik; entegrasyonda sözleşmeden sahte karşı taraf, gerçek ağa çıkmama, bağlantı bilgisinin yalnızca yapılandırmadan okunması |
| **Boyut**: küçük, orta, büyük | Koşacak aşamaları (yukarıdaki üç yol). Küçük iş tek tarafta (BE ya da FE) olur |
| **Test komutu** | Projenin testlerini koşan komutu. Kovan projenin yapısından önerir (`./mvnw -q test`, `mvn -q test`, `./gradlew test`, `gradle test`, `npm test`); kendi komutunu yazabilirsin. Proje kökünde koşar |
| **Yazma alanı** | Ajanların yazabileceği klasör ve dosyaları (`proje/` altında) ve yeni testlerin yerini. Uygun değilse onaylama, ne değişsin yaz: keşif notunla yeniden çalışır |

Kartı onaylamadan kod yazılmaz. Yazma alanının dışındaki her değişiklik sistemce geri alınır ve sınır ihlali olarak kaydedilir.

### Verdiğin her şey bir güvenceye dönüşür
- **Baz çizgisi.** İş başlamadan projenin testleri koşar. Kırmızıysa iş başlamaz; komutu daraltır (ör. yalnızca ilgili modül) ya da durdurursun.
- **Önce kırmızı.** Yeni test (küçük işte *kıran test*, kalemlerde *kabul testi*) kod yazılmadan önce yazılır ve sistem onu koşar: **başarısız olmalı**. Geçiyorsa hatayı ya da isteği yakalamıyordur; onay kuruluna gitmeden yazara döner. Onay kurulu, testin doğru sebeple kırmızı olup olmadığına test çıktısıyla bakar. Sonra test kilitlenir. Kod yazıldıktan sonra teste geri dönersen (ör. kabulden "notumla geri gönder") kırmızı beklenmez; düzeltilen test, kod aşaması yeniden doğrulanırken yeşil olarak koşar.
- **Sonra yeşil.** Yazılımcı yalnızca yazma alanına yazar; kilitli yeni testler ve projenin mevcut testleri birlikte yeşil olmalıdır. Mevcut Sistem Analisti her kod aşamasında "korunması gereken bir davranış bozuldu mu" diye bakar.
- **Test senaryoların.** Eklerde verdiğin her senaryo bir teste çevrilir; hatada, hatayı yeniden üreten girdi aynen kullanılır.

### Çıktı: yama
Kabul aşamasında ve iş bitince `cikti/` klasörü hazırdır (fikir ekranında **Yamayı aç**, Dosyalar panelinde **Yama** sekmesi):

| Dosya | Ne |
|---|---|
| `degisiklik.patch` | Birleşik diff. Projenin kökünde `git apply degisiklik.patch`; git yoksa `patch -p1 < degisiklik.patch` |
| `OKU.md` | Nasıl uygulanır, hangi dosyalar değişti |
| `degisiklik-notu.md` | Ne istendi, ne değişti ve neden, nasıl test edildi, projeye alınırken yapılacaklar, geri alma, riskler |
| `dosyalar/` | Yamaya girmeyenler: ikili ve UTF-8 olmayan dosyaların yeni halleri (elle kopyalanır) |

Sonraki istek için yamayı projene uygula ve aynı klasörle yeni bir iş başlat. Bu başlangıçta "yeni sürüm" yoktur; her iş kendi yamasıyla biter.

### Değişiklikleri ekranda görmek

Yamayı dosya olarak açmadan, neyin değiştiğini bir editördeki gibi görürsün. Proje ile çalış akışında ve onay kurullu mevcut proje işinde aynıdır.

| Nerede | Ne görürsün |
|---|---|
| Teslim kapısında **Değişiklikler** bölümü | Her dosya için eklenen (yeşil, `+`) ve silinen (kırmızı, `−`) satırlar, eski ve yeni satır numaralarıyla; dosya başına ve toplamda kaç satır eklendi, kaç satır silindi |
| Dosyalar panelinde **Proje** sekmesi, değişen dosya | Dosyanın tamamı; bu işte eklenen satırlar yeşil, üstünden satır silinen yer kırmızı çizgiyle işaretli. Görünüm ilk değişikliğe kayar |
| Dosyalar panelinde **Yama** sekmesi, `degisiklik.patch` | Aynı satır satır görünüm |

- **Kaynak yamanın kendisidir.** Ekranda gördüğün ile `git apply` ile uygulayacağın aynı metindir; ayrıca bir karşılaştırma yapılmaz, model çağrılmaz.
- **İş bittikten sonra da durur;** dosyalar kapalı gelir, başlığına tıklayınca açılır.
- **İş yeniden yazılırken görünmez.** Geri gönderdiğin iş sürerken diskteki yama önceki teslimin halidir; bölüm bir sonraki teslimde yenisiyle gelir.
- **Sınırlar:** dosya başına 1.500, yamada toplam 6.000 satır gösterilir; kalanı yama dosyasındadır, eklenen ve silinen sayıları yine tamdır. İkili ve UTF-8 olmayan dosyalar satır satır gösterilmez.

### Bilinen sınırlar
- Test komutu senin makinende çalışabilmelidir: derleme aracı ve bağımlılıklar hazır olmalı. `node_modules` kopyalanmaz; gerekiyorsa komutu kurulumla başlat (`npm ci && npm test`).
- Kovan karşı ekibin sistemine bağlanmaz: entegrasyonda testler sözleşmeden üretilmiş sahte karşı tarafla koşar. Gerçek bağlantıyı sen denersin; değişiklik notu bunu "projeye alınırken yapılacaklar"da hatırlatır.
- Eklere parola ya da anahtar koyma; bağlantı bilgisi gerekiyorsa yalnızca ortam değişkeninin adını yaz. Hibrit ve Hepsi Claude modlarında proje ve ekler Claude'a gider (bkz. [Gizlilik](#gizlilik-hangi-modda-ne-makineden-çıkar)).
- UTF-8 olmayan dosyaları (ör. Windows-1254) ajan değiştirirse kodlama bozulabilir; bu dosyalar yamaya girmez, `dosyalar/` altında ayrıca teslim edilir ve notta listelenir. Uygulamadan önce gözle kontrol et.
- Sınır denetimi her ajan çağrısından önce çalışma kopyasının kopyasını alır; büyük projede bu yavaşlatır. İşin geçtiği modülün klasörünü vermek en hızlısıdır.
- Deneme modu yalnızca Kovan'la gelen `ornekler/proje-ornek` ile gerçek bir değişiklik yapar.

### Örnekle dene
`ornekler/proje-ornek` uydurma, küçük bir taksit hesabı projesidir ve bilerek bırakılmış bir hatası vardır (kalan kuruş kaybolur). Yeni fikirde **Taksit planında kalan kuruş** örneğini seç; Deneme modunda token harcamadan kartı, kıran testi ve yamayı görürsün.

---

## Hızlı başlangıç

1. Klasörü bir yere aç, ör. `~/Projeler/kovan`.
2. `Baslat.command`'a çift tıkla. İlk seferde npm paketlerini kurar ve arayüzü derler (~1 dk); sonra tarayıcıda `http://127.0.0.1:8765` açılır.
   - macOS "doğrulanamadı" derse: **Sistem Ayarları → Gizlilik ve Güvenlik → Yine de Aç**. Ya da Terminal'de: `cd ~/Projeler/kovan && bash Baslat.command`
   - Windows'ta `Baslat.cmd`'ye çift tıkla; aynı işleri yapar (bkz. [Windows](#windows)). Node kurmadan çalıştırmak için: [kurulumsuz Windows paketi](#kurulumsuz-windows-paketi).
3. **Yeni fikir** → "Örnekle doldur: Flora AI bakım paneli" → Akış **Tam yığın** → Mod **Deneme** → **Fikri başlat**. Token harcamadan bütün ekibi, soruları ve kararları görürsün.
   Yalın akışı denemek için "Taksit planında kalan kuruş" ya da "Merhaba dünya servisi (boş proje)", ekip akışını denemek için "Flora AI analiz kredisi" (Mini akış).
4. Gerçek iş için mod: **Hibrit** (Ollama kuruluysa), **Hepsi Claude** ya da kod makineden çıkmamalıysa **Hepsi yerel**.

**Gereksinimler:** macOS (Windows için bkz. [Windows](#windows)), **Node.js 20.19+ ya da 22.12+** (LTS önerilir), Claude Code (kurulu ve giriş yapılmış: Terminal'de bir kez `claude`). Hibrit için ayrıca Ollama 0.14+.

Terminal'den: `npm install`, `npm run build`, `npm start` (deneme modu varsayılan olsun: `npm run deneme`).

### Windows
Kovan klasöründeki `Baslat.cmd`'ye çift tıkla (ya da komut isteminde `Baslat.cmd`; deneme modu için `Baslat.cmd --deneme`). İlk seferde paketleri kurar ve arayüzü derler, sonra tarayıcıda `http://127.0.0.1:8765` açılır. Kapatmak için siyah pencerede Ctrl+C ya da pencereyi kapat.

`Baslat.cmd` kendisi bir şey kurmaz; yalnızca Windows'un kendi araçlarını (cmd, `where`, `findstr`, `start`) ve Node'u kullanır. Klasörü zip olarak indirdiysen önce zip'i aç ("Tümünü ayıkla"); zip'in içinden çalıştırılırsa başlatıcı bunu söyler.

**Ne denendi, ne denenmedi:** başlatıcıyı GitHub'ın Windows makinesi her gönderimde uçtan uca dener (`ci/windows-baslat-test.ps1`): boşluklu ve Türkçe harfli bir klasörde kurulum ve derleme, Kovan'ın deneme modunda açılması, açıkken ikinci başlatma, PATH'te Node yokken yaygın kurulum yerinde bulma, Node hiç yokken ve zip açılmadan verilen mesajlar. Başlatıcı orada ilk kez Aralık 2026'da açıldı. Aynı deneme, açılan Kovan'da deneme modunda bir işi de baştan sona sürer (`ci/is-dene.mjs`): proje haritası, iş kartı, önce kırmızı görülen kabul testi, kod, yama, yamanın temiz kopyaya uygulanması (`git apply`), **Teslimde dene** ve kabul orada koştu (testler bash ile, boşluklu ve Türkçe harfli klasörde). Bir kullanıcının kendi Windows bilgisayarında elle denenmedi; gerçek modelle bir iş Windows'ta hiç koşmadı.

| Gerekli | Ne için | Yoksa |
|---|---|---|
| Node.js 20.19+ ya da 22.12+ | Kovan'ın kendisi | Açılmaz |
| npm paketleri (`npm ci`) | Kovan'ın kendisi; ilk açılışta indirilir | Açılmaz. Kurumda npm aynası gerekir: `npm config get registry` |
| `bash` (Git for Windows ile gelir) | Test komutları, ajanların Bash aracı, `kovan-test.sh` | Kovan açılır; kod işlerinde testler koşmaz. Sorular (iş türü **Soru**) test koşmadığı için büyük olasılıkla çalışır (denenmedi) |

- Kurum bilgisayarında bunların kurulumu BT onayı ister; Kovan kendiliğinden bir şey kurmaz, kurulumu atlatmaya çalışmaz.
- `Baslat.cmd` Git for Windows'un bash'ini (`Program Files\Git\bin`) PATH'in önüne alır. WSL'in bash'i (`System32\bash.exe`) ayrı bir Linux'ta çalışır, Windows'taki Node'u görmeyebilir; başlatıcı bunu uyarır.
- Dış ayar: kullanıcı klasöründeki `.kovan\kovan.yaml` varsa (`%USERPROFILE%\.kovan\kovan.yaml`) kendiliğinden okunur.
- Komut isteminden elle: `npm ci`, `npm run build`, `npm run deneme` ya da `npm start -- --ayar "%USERPROFILE%\.kovan\kovan.yaml"`. PowerShell `npm`'i engellerse ("running scripts is disabled") cmd kullan.
- `Baslat.cmd hazirla` yalnızca paketleri kurar ve arayüzü derler; Kovan'ı açmaz, hata olursa tuş beklemeden çıkar (otomatik denetim için). `KOVAN_TARAYICI_ACMA` ortam değişkeni tanımlıysa başlatıcı tarayıcıyı açmaz. Port `KOVAN_PORT` ile değişir.
- Windows'ta farklı olanlar: klasör seçme penceresi yok (yolu elle yapıştır); işletim sistemi kasası yok (anahtar bellekte, kalıcı için `anahtar_dosyasi`); **Durdur** ve süre aşımında ajanın açtığı alt süreçler kapanmayabilir.
- Satır sonları: Windows'ta proje dosyaları çoğunlukla CRLF'dir. GitHub'daki denemede görülen: değişiklik görünümünde bu satırların sonunda `\r` kalır (ekranda görünmez) ve deneme motorunun eklediği satırlar LF olduğu için değişen dosyada satır sonları karışık kalır (yama yine uygulanır, testler geçer). Kovan'ın kendi ajan döngüsündeki Edit aracı metni birebir eşleştirir: modelin LF ile yazdığı çok satırlı `old_string`, CRLF bir dosyada bulunamaz (koddan okundu, denenmedi). Düzeltilmedi.
- Node'un klasör kopyası (`fs.cpSync`, `recursive`, filtresiz) Windows'ta Türkçe harfli yolda Node'u çökertiyor (Node 22.23'te GitHub'daki denemede iki kez görüldü). Kovan bu çağrıyı kullanmaz: dosyaları tek tek kopyalar, Teslimde dene'nin kopyası filtrelidir ve orada çalıştı. Yeni kod yazarken de kullanma (`baslat-windows.test.ts` sınar).

#### Kurulumsuz Windows paketi
Node kurmadan çalıştırmak için: tek bir zip, içinde Node. Zip'i aç ("Tümünü ayıkla"), çıkan klasördeki `Baslat.cmd`'ye çift tıkla. İlk açılışta bir şey indirmez, derlemez; internet gerekmez.

| Pakette | Ne |
|---|---|
| `Baslat.cmd` | Paketin başlatıcısı (`dagitim/Baslat.cmd`). Hiçbir şey kurmaz, npm çağırmaz; hep paketteki Node'u kullanır (bilgisayarda başka bir Node olsa da) |
| `node\` | Node.js çalışma zamanı (`node.exe`) ve lisansı |
| `uygulama\` | Kovan'ın kaynağı, derlenmiş arayüz, çalışma zamanı bağımlılıkları (geliştirme araçları, testler, sınav yok), örnekler |
| `BENIOKU.txt`, `SURUM.txt` | Kısa kullanım notu; Kovan'ın ve Node'un sürümü |

- **Nereden:** sürüm etiketi (`v0.8.0` gibi) gönderilince GitHub'ın Windows makinesi paketi üretir, dener ve deponun **Releases** sayfasına `kovan-windows-<sürüm>.zip` adıyla ekler. Her gönderimde de üretip dener; o paket iş akışının (**Actions → Windows paketi**) çıktılarında durur.
- **Paketin çözmediği:** kod işlerinde `bash` (Git for Windows), üzerinde çalışacağın projenin kendi araçları (testini koşturan komut: `npm`, `mvn` …) ve bir model yine gerekir. Pakette yalnızca `node.exe` var, `npm` yok; paketteki Node PATH'e eklenmez, senin projenin testleri senin araçlarınla koşar.
- **Veri:** işler ve proje belleği paketin içinde, `uygulama\calisma` klasöründe durur. Yeni sürüme geçerken bu klasörü yeni paketin `uygulama` klasörüne taşı; ya da dış ayarda `calisma_dizini` ile paketin dışında sabit bir yer göster.
- **Kurum bilgisayarı:** paket de dışarıdan gelen bir programdır (`node.exe`); çalıştırılıp çalıştırılamayacağına BT karar verir. Kurumun güvenlik yazılımı `node.exe`'yi engellerse başlatıcı bunu söyler.
- `Baslat.cmd denetle` paketi dener (dosyalar tam mı, paketteki Node çalışıyor mu, bash var mı), Kovan'ı açmaz. `--deneme`, `--port`, `KOVAN_PORT`, `KOVAN_TARAYICI_ACMA` ve `%USERPROFILE%\.kovan\kovan.yaml` depodaki başlatıcıdaki gibi çalışır.
- **Nasıl üretilir:** `ci/paketle.mjs` (önce `npm ci` ve `npm run build`). Pakete yalnızca git'in izlediği dosyalar ve arayüzün derlemesi girer; çalışma klasörü, günlükler, izlenmeyen notlar giremez. Windows paketi Windows'ta üretilir (`node.exe` ve esbuild işletim sistemine özgü): `.github/workflows/windows-paket.yml`. Başka işletim sisteminde betik zip üretmez, yalnızca içeriği denemek için bir klasör çıkarır.
- **Ne denendi, ne denenmedi:** paketi GitHub'ın Windows makinesi her gönderimde üretir ve dener (`ci/windows-paket-test.ps1`); ilk kez Aralık 2026'da üretildi (45 MB zip, Node 22). Orada görülenler: zip boşluklu ve Türkçe harfli bir klasöre açılıyor; PATH'te Node yokken `Baslat.cmd` Kovan'ı 1-2 saniyede açıyor; bilgisayarda başka bir Node varken de paketteki Node kullanılıyor; paketten açılan Kovan'da deneme modunda bir iş baştan sona koşuyor (harita, iş kartı, kırmızı test, kod, yama, Teslimde dene, kabul); zip açılmadan çalıştırılınca ve paketteki Node çalışmayınca anlaşılır mesaj geliyor. Görülmeyenler: bir kullanıcının kendi bilgisayarında elle deneme (zip'i Windows Gezgini ile açmak, SmartScreen, kurumun güvenlik yazılımı), bash'i olmayan bir Windows, gerçek modelle bir iş. Kurum içi HTTPS sertifikaları için bir şey yapılmıyor (kurum LLM'i adımında bakılacak).

---

## Hibrit için yerel Qwen kurulumu

**Tek tık:** `Ollama-Kur.command`'a çift tıkla. Betik:

1. macOS sürümünü (14+), işlemciyi ve belleği kontrol eder,
2. Ollama yoksa resmî uygulamayı indirip Uygulamalar'a kurar,
3. bağlam uzunluğunu **64k** yapar (`launchctl setenv OLLAMA_CONTEXT_LENGTH`, yeniden başlatmalardan sonra da geçerli) ve Ollama'yı yeniden başlatır,
4. belleğine uygun modeli indirir ve `kovan.yaml`'daki model satırını günceller,
5. Kovan'ın kullandığı yolu (Anthropic uyumlu `/v1/messages`) gerçek bir istekle dener ve yüklü modelin bağlamını gösterir.

Tekrar çalıştırmak güvenlidir; kurulu olanı yeniden kurmaz. Model seçimini ezmek için Terminal'de: `KOVAN_MODEL=qwen3-coder:30b ./Ollama-Kur.command`.

**Elle kurulum:**
1. [Ollama](https://ollama.com) uygulamasını kur. **0.14 veya üstü** olmalı; Claude Code ile konuşabilmesi bu sürümden geliyor.
2. Ollama **Settings → Context length** değerini **64k** yap. Bu en kritik ayar: bağlam küçük kalırsa ajan saçmalar. Ortam değişkeniyle: `launchctl setenv OLLAMA_CONTEXT_LENGTH 65536`, sonra Ollama'yı yeniden başlat. Terminal'den çalıştırıyorsan: `OLLAMA_CONTEXT_LENGTH=65536 ollama serve`
3. Modeli indir: `ollama pull qwen3-coder:30b`
4. Kovan'ı yeniden başlat. Üst çubukta **Yerel: hazır** görmelisin.

| Mac belleği | Model (`kovan.yaml` → `motorlar.qwen-yerel.model`) |
|---|---|
| 32 GB ve üstü | `qwen3-coder:30b` (MoE, hızlı; varsayılan) |
| 16-24 GB | `qwen3.5:9b` (küçük; basit kalemlerde iş görür, zor kalemde "Claude'a devret") |
| 16 GB altı | Yerel ajan kodlaması zayıf kalır. **Hepsi Claude** modunu öneririm. |

**Kovan'ın kendi ajan döngüsüyle (OpenAI uyumlu yol).** Ollama'yı `claude` CLI'ı yerine, bankadaki kurum LLM'iyle aynı yoldan da bağlayabilirsin. Bu Claude Code gerektirmez ve kurum ortamının provasıdır:

```yaml
yerel_motor: qwen-yerel
motorlar:
  qwen-yerel: { tur: openai, adres: http://127.0.0.1:11434/v1, model: qwen3:8b, baglam_token: 32768 }
```

Yerel adresteki (`127.0.0.1`, `localhost`) bir motora aynı anda **tek** ajan çağrısı gider, diğerleri sırada bekler ve süreleri sıraları gelince başlar (Ollama tek istek işler). Kurum sunucusunda varsayılan 4; motor ayarında `es_zamanli` ile değişir. 8B bir model M1'de bir belgeyi 10-20 dakikada yazar; dış ayarda `ajanlar: { "*": { sure_dk: 45 } }` ile süre sınırını büyüt. Ollama'yı bağlamı büyüterek başlat: `OLLAMA_CONTEXT_LENGTH=32768 OLLAMA_FLASH_ATTENTION=1 OLLAMA_KV_CACHE_TYPE=q8_0 ollama serve`. 16 GB'lık bir Mac'te 8-9B model ve 32k bağlam sığar; ekip akışlarının büyük belgeleri bu bağlamı aşabilir; küçük işlerle ve Proje ile çalış'la başla.

**Uzun yerel koşular.**
- **Uyku sayılmaz.** Süre sınırları (ajan çağrısı, tek istek, test komutu, Bash) uyanık zamanla ölçülür. Mac uyurken geçen süre sınıra sayılmaz; uyanınca çağrı kaldığı yerden sürer. Mac yine de uyurken çalışmaz: pilde ve kapak kapalıyken uyur. Uzun koşuda prize tak, kapağı açık bırak; `caffeinate -i` boşta uykuyu engeller, pilde kapak kapanınca uykuyu engellemez.
- **Bitmeyen yanıt adımı yemez.** Tek bir istek en çok adım süresinin yarısı kadar sürer (en az 15 dk; motor ayarında `istek_sure_dk`), yanıt en çok 8.192 token olur (düşünme dahil; `en_fazla_token`). Sınırda kesilen yanıt aynı adımda yeniden denenir; token sınırında kesilen belge yarım olduğu için kabul edilmez. F-010'da başarılı 88 yanıtın en uzunu 5.842 token ve 18 dakikaydı; bitmeyen 7 yanıt ise 45 dakikalık adımı tek başına yemişti.
- **Düşünme.** `qwen3` her yanıttan önce varsayılan olarak düşünür. Kovan bu metni görmez ama süresini öder: bu Mac'te "2+2 kaç?" sorusunun cevabı ("4") için 149 token üretti. Motor ayarında `dusunme: false` düşünmeyi kapatır. Kovan bunun için iki alan gönderir: Ollama'nın okuduğu `reasoning_effort: "none"` ve vLLM ile SGLang'in okuduğu `chat_template_kwargs: {enable_thinking: false}`. Aynı soruda üretim 2 token'a indi. Ollama 0.40'ta `think: false` düşünmeyi yalnızca kısalttı, `/no_think` ise hiç etkilemedi. Düşünmeyi kapatmanın belge ve inceleme kalitesine etkisi ölçülmedi.

Ollama değişkenlerini (`ANTHROPIC_BASE_URL` vb.) `~/.zshrc`'ye ya da `~/.claude/settings.json`'a yazma. Kovan bunları yalnızca yerel ajanların çağrısına koyar, Claude ajanları için temizler. `settings.json`'daki değerler ise Kovan'ın ayarını ezer.

---

## Kurum içi LLM ile çalıştırmak

Kurumunun kendi LLM servisi (ör. vLLM ya da bir ağ geçidi arkasında Qwen) ve bir API anahtarı varsa bütün ajanları ona bağlayabilirsin. Hiçbir çağrı Claude'a gitmez ve Claude Code gerekmez: `tur: openai` motorunda ajanlar **Kovan'ın kendi ajan döngüsüyle** çalışır.

**Ollama gerekmez.** Ollama yalnızca Hibrit modda, Kovan'ı kendi makinende yerel bir Qwen'le denemek içindir. OpenAI uyumlu `/v1/chat/completions` sunan herhangi bir servis (kurumun LLM'i, iç ağdaki bir vLLM, bir ağ geçidi) adresi ve anahtarıyla doğrudan bağlanır. Kovan'ın çalıştığı makinede yalnızca Node.js ve npm bağımlılıkları gerekir; Docker, Ollama ve Claude Code gerekmez.

```
Tarayıcı ──► Kovan (127.0.0.1:8765) ──► Kovan ajanı (alt süreç) ──HTTPS + anahtar──► https://llm.kurum.local/v1
                    │                          │
                    └── calisma/F-xxx/         └── araçlar: Read, Write, Edit, Glob, Grep, Bash (izinli kalıplar)
```

### Kısaca: beş adım
1. Ayar dosyasını repo dışına koy: `ornekler/kurum-ayar.ornek.yaml` → `~/.kovan/kovan.yaml`.
2. İçinde `adres` ve `model`'i yaz. Anahtarın kendisini yazma.
3. Anahtar başlığı `Authorization: Bearer` değilse `anahtar_basligi` yaz (ör. `api-key`, `x-api-key`).
4. `npm start -- --ayar ~/.kovan/kovan.yaml`, sonra arayüzde **Ayarlar** → API anahtarını gir → **Kaydet ve dene**.
5. Üst çubukta motor **hazır** görünsün; önce Deneme, sonra Mini akışla küçük bir fikir koş.

### API anahtarı: Ayarlar ekranı
Anahtarı tarayıcıdan, **Ayarlar** sayfasından girersin. **Kaydet ve dene**, `GET /v1/models` ile bağlantıyı hemen dener; yanlış anahtar, yanlış başlık ya da ulaşılamayan adres orada söylenir.

| Nerede durur | Ne zaman |
|---|---|
| Yalnızca bellekte (varsayılan) | Kovan kapanınca silinir; her açılışta yeniden girersin. Diske hiçbir şey yazılmaz |
| İşletim sisteminin kasası ("kalıcı" kutusu) | Mac'te Anahtar Zinciri, Linux'ta Secret Service (`secret-tool`). Kovan açılınca oradan okur. **Anahtarı sil** kasadan da siler |

- Anahtar yalnızca bu makinedeki Kovan sunucusuna gider. Hiçbir yanıtta, `/api/durum`'da, günlükte ya da ayar dosyasında görünmez; kasaya komut satırından değil stdin'den yazılır.
- Sıra: ekrandan girilen > `anahtar_dosyasi` > `anahtar_degiskeni` > kasa. Otomasyon için dosya ve ortam değişkeni hâlâ çalışır.
- Windows'ta kasa desteği yok (denenmedi); anahtar yalnızca bellekte tutulur.

En küçük ayar:
```yaml
claude: false
modlar: [yerel, deneme]
motor: yerel
yerel_motor: kurum-llm
motorlar:
  kurum-llm:
    tur: openai
    adres: https://llm.kurum.local/v1
    model: qwen3-coder                 # GET /v1/models'taki id
    anahtar_degiskeni: KURUM_LLM_ANAHTAR
    # anahtar_basligi: api-key         # Bearer değilse
    # ca_dosyasi: ~/.kovan/kurum-kok.pem
ajanlar:
  "*":
    motor: kurum-llm
```

### Bağlantıyı elle denemek
Kovan'ı açmadan önce adresin, anahtarın ve tool calling'in çalıştığını gör:
```bash
curl -s https://llm.kurum.local/v1/models -H "Authorization: Bearer $KURUM_LLM_ANAHTAR"
```
```bash
curl -s https://llm.kurum.local/v1/chat/completions -H "Authorization: Bearer $KURUM_LLM_ANAHTAR" -H "Content-Type: application/json" -d '{"model":"qwen3-coder","messages":[{"role":"user","content":"README.md dosyasını oku"}],"tools":[{"type":"function","function":{"name":"Read","parameters":{"type":"object","properties":{"file_path":{"type":"string"}},"required":["file_path"]}}}]}'
```
İkinci yanıtta `tool_calls` görünmeli. Görünmüyorsa sunucuda tool calling kapalıdır (aşağıdaki notlara bak); Kovan yine de metin biçimine geçerek sürer, ama daha az güvenilir.

### Kuruma sorulacaklar
| Soru | Ayardaki karşılığı |
|---|---|
| API OpenAI uyumlu mu (`/v1/chat/completions`, `GET /v1/models`)? | `adres` (`/v1` dahil) |
| Tool calling açık mı? | açık değilse `arac_bicimi: metin` |
| Anahtar hangi başlıkta? | `anahtar_basligi` |
| Model adı ve bağlam penceresi? | `model`, `baglam_token` |
| Model düşünen bir model mi (Qwen3 gibi), sunucu `chat_template_kwargs` ya da `reasoning_effort` kabul ediyor mu? | `dusunme: false` |
| İç ağ sertifikası kurumun kendi kökünden mi? | `ca_dosyasi` |
| Ağ geçidinin zaman aşımı kaç saniye? | ajanların `sure_dk`'sı bundan kısa olmamalı |
| Java hedefinde Maven bağımlılıkları nereden iner? | kurumun Maven aynası (`~/.m2/settings.xml`) |

### Nasıl çalışıyor
- Model, OpenAI uyumlu `/chat/completions` üzerinden araç çağırır: Read, Write, Edit, MultiEdit, Glob, Grep, Bash. Kovan araçları çalıştırır, sonucu modele verir; model araç çağırmadan yanıt verince o yanıt ajanın çıktısıdır.
- Araç adları ve izin kalıpları (`izinli_komutlar: "Bash(npm test:*)"`) Claude Code'unkiyle aynı, ajan kartları değişmez.
- Yollar çalışma dizinine hapsedilir; Bash yalnızca kartın izinli kalıplarına uyan komutları çalıştırır. Kovan'ın sınır denetimleri (yazma alanı, kilitli testler) her motorda olduğu gibi burada da geçerli.
- Her ajan çağrısı ayrı bir süreçte çalışır: **Durdur** dediğinde açtığı komutlarla birlikte kapanır.
- Sunucu tool calling'i ayrıştırmıyorsa (vLLM'de tool parser kapalıysa) Kovan Qwen'in metin biçimindeki `<tool_call>` bloklarını okur; sunucu `tools`'u reddederse araçları sistem isteminde anlatıp sürdürür.

### Kurulum
1. `ornekler/kurum-ayar.ornek.yaml`'ı **repo dışına** kopyala (ör. `~/.kovan/kovan.yaml`); adresi ve model adını yaz.
2. API anahtarını bir ortam değişkenine (`export KURUM_LLM_ANAHTAR=...`) ya da yalnızca senin okuyabildiğin bir dosyaya (`chmod 600`) koy. Anahtarın kendisini ayar dosyasına yazarsan Kovan açılmaz.
3. `npm start -- --ayar ~/.kovan/kovan.yaml` (ya da `KOVAN_AYAR=... npm start`). Mac'te `Baslat.command`, `~/.kovan/kovan.yaml` varsa onu kendiliğinden okur; çift tıklayınca ortam değişkenleri gelmediği için orada `anahtar_dosyasi` kullan.
4. Üst çubukta motorun adı **hazır** görünmeli. Kovan açılırken `GET /v1/models` ile adresi, anahtarı ve model adını dener.

### Dış ayar dosyası
Dış dosyada yazdığın her üst anahtar repodaki `kovan.yaml`'ın aynı anahtarının yerine geçer; yazmadıkların repodaki gibi kalır.

| Anahtar | Ne yapar |
|---|---|
| `claude: false` | Claude'a hiç bağlanma; `claude` komutu aranmaz, Hepsi Claude modu kapanır |
| `modlar: [yerel, deneme]` | arayüzde ve API'de açık modlar |
| `yerel_motor: kurum-llm` | Hepsi yerel modunun motoru |
| `motorlar` | repodaki motor listesinin yerine geçer. `tur: openai` alanları: `adres`, `model`, `anahtar_degiskeni` ya da `anahtar_dosyasi`, `anahtar_basligi` (varsayılan `Authorization: Bearer`), `ek_basliklar`, `ca_dosyasi`, `arac_bicimi` (`otomatik`, `openai`, `metin`), `baglam_token`, `sicaklik`, `en_fazla_token` (yanıt başına; varsayılan 8192, `0`: sınır yok), `istek_sure_dk` (tek isteğin sınırı; varsayılan adım süresinin yarısı, en az 15 dk), `dusunme` (`false`: düşünen modelde düşünmeyi kapatır), `en_fazla_tur` |
| `ajanlar` | kart ayarlarını değiştirir: `"*"` bütün ajanlar, kart kimliği tek ajan. Yalnızca `motor`, `model`, `yerel_model` (o motordaki model), `sure_dk`, `butce_usd`, `efor`. Araçlar, izinler ve sistem promptu kartta kalır; yetki dışarıdan genişletilmez |

### Sunucu tarafı için notlar
- **Tool calling:** vLLM'de Qwen3-Coder için sunucu `--enable-auto-tool-choice --tool-call-parser qwen3_coder` ile açılmalı. Açık değilse Kovan metin biçimine geçer, ama yerel tool calling daha güvenilir.
- **Bağlam:** ajan istemleri belgeleri ve kararları taşır; en az 32k, tercihen 64k ve üstü bağlam ver, `baglam_token`'ı ona göre yaz. Eski araç çıktıları bu sınıra göre kısaltılır.
- **İç ağ HTTPS'i:** sertifika kurumun kendi kök sertifikasıyla imzalıysa `ca_dosyasi` ile ver (varsayılan köklere eklenir).
- **Model adları:** `model` ve ajanların `yerel_model` değeri `GET /v1/models`'taki `id` ile aynı olmalı.

### Sınırlar
- Kovan'ın çalıştığı makinede Node.js 20.19+ ya da 22.12+ ve `bash` gerekir (test betikleri ve Bash aracı). Windows'ta Git for Windows'un bash'i gerekir; denenmedi (bkz. [Windows](#windows)).
- İstekler akışsız (streaming yok). Ağ geçidi uzun yanıtları belli bir sürede kesiyorsa ajan yarıda kalır; geçidin zaman aşımını ajan sürelerine göre ayarla. Kovan'ın kendi istek sınırı `istek_sure_dk`'dır (varsayılan adım süresinin yarısı).
- Kurum LLM'inde maliyet 0 görünür; token sayıları adım adım tutulur.
- Kovan'ın kendi Read aracı metin dosyalarını okur. Eklerde analiz dokümanı `.docx` (HTML'e çevrilir), `.md`, `.txt`, `.html` ya da `.csv` olmalı; `.pdf`, `.xlsx` ve görseller bu motorda okunamaz.

---

## Ekip ve onay kurulları

### Ajan başına motor ve model

**Ajanlar** ekranında her ajanın altında **Motor** (Claude ya da `kovan.yaml`'daki bir motor, ör. `qwen-yerel`) ve **Model** (Claude: `sonnet`, `opus`, `haiku`; Ollama: sunucudaki modeller listelenir) seçilir. **Kaydet** sonraki ajan çağrısından itibaren geçerlidir; **Varsayılana dön** kartın değerine döner.

- **İncelemeler ve oylar (Claude)**: Ajanlar ekranının üstündeki seçim, Claude'daki onay kurulu incelemelerini ve ekip oylarını daha ucuz bir modelle (ör. `haiku`) çalıştırır; belgeleri, planları ve kodu yazan çağrılar ajanın kendi modelinde kalır. Claude kullanımının yaklaşık yarısı incelemelerden gelir. Dosyada: `kovan.yaml` → `claude_inceleme_modeli: haiku`.
- Seçim **Hibrit** modda geçerlidir. **Hepsi Claude** ve **Hepsi yerel** bütün ajanları tek motora alır.
- Sıra: kart (`ajanlar/*.md`) < dış ayar (`ajanlar:`) < ekran seçimi. Yalnızca motor ve model değişir; araçlar, izinler ve sistem istemi kartta kalır.
- Seçimler repo dışında, `~/.kovan/ajan-secimleri.json`'da durur (`KOVAN_AJAN_SECIMLERI` ile başka bir yol).

| Ajan | Motor | Üretir | Onay kurullarında | Ortak kararda |
|---|---|---|---|---|
| Ürün Sahibi (PO) | Claude | kapsam ve kabul paketi, gelişim önerileri | analiz, UX, teslim planı, test senaryoları, teslim paketi | oy verir |
| İş Analisti (ANLZ) | Claude | analiz belgesi | UX, teknik plan, test senaryoları, kabul testleri (senaryo), kod (uygunluk) | oy verir |
| UX Tasarımcı (UX) | Claude | `tasarim/`: akışlar, tıklanabilir prototip, arayüz sözleşmesi | FE kalemleri | – |
| Ana Mimar (TKM) | Claude | teknik plan ve uygulama sırası | analiz, teslim planı, kod, birleştirme | oy verir |
| Proje Yöneticisi (PJY) | Claude | teslim planı (iş kalemleri), teslim paketi | – | – |
| Test Analisti (KTST) | Claude | kalemlere bağlı FE + BE test senaryoları | analiz (uç durum ve kalite), test altyapısı, kabul testleri, kod (test hilesi) | – |
| Test Otomasyon (OTOM) | Claude | test altyapısı, her kalemin kabul testleri (kilitlenir), uçtan uca senaryolar | – | – |
| Yazılımcı BE (BCKD) | **Qwen (yerel)** | `backend/` | – | – |
| Yazılımcı FE (FE) | **Qwen (yerel)** | `frontend/` | – | – |
| Güvenlik (SCRT) | Claude | – | teknik plan, kod (yalnızca KRİTİK/YÜKSEK için DÜZELT) | – |
| **Büyük Birader (BB)** | Claude | – | onay kurulunda değil, üstünde: her aşamada kuruldan sonra işin tamamına bakar; Uygun, Dikkat ya da Veto | – |
| Mevzuat ve Uyum (UYUM) | Claude | – | analiz; konu varsa UX ve teknik plan | – |
| Mevcut Sistem Analisti (MSA) | Claude | iş kartı ve keşif (salt okunur, koda atıflı) | onay kurullu proje akışında fark analizi, teknik plan, kod (mevcut davranış) | – |
| Haritacı (HRT) | Claude (`haiku`) | [proje haritası](#proje-haritası): dosya notları ve genel bakış. Araçsızdır; bir işin aşaması değildir, haritayı sen başlatırsın | – | – |

**Rolleri ve sınırları kim belirliyor?** Kartlar, yaygın yazılım ekibi rollerinden çıkarılmış bir başlangıç taslağıdır; kod değil, `ajanlar/*.md` dosyalarında düz metindir. Her kartta rol, görev, "Sınırların" listesi, ne zaman soru soracağı ve inceleyen olduğunda neye bakacağı yazar. Yazma alanı, araçlar ve izinli komutlar ise ön bilgide ve akış dosyasında tanımlıdır ve sistem tarafından uygulanır. Kendi ekibinin gerçek iş tanımlarıyla değiştirmen beklenir: kartı düzenle, Kovan'ı yeniden başlat.

**Arayüz sözleşmesi:** UX her önemli element için sabit bir `id` belirler. Playwright testleri bu kimliklere göre yazılır, FE Yazılımcı aynılarını JSX'te kullanmak zorundadır. Yerel modelin belirsizlikte kaybolmasını azaltan şey bu.

**Mevzuat ajanı hukuki görüş vermez.** Riskleri işaretler; fikirde mevzuat konusu yoksa bunu bir kez söyleyip çekilir. Hukuki bir riski kabul etmek gibi kararları sana bırakır. Madde ya da numara uydurmaması kartında kural olarak yazılı; emin değilse "uzman teyidi gerekir" der.

---

## Üretilen uygulamanın yığını

Yeni fikirde bir **hedef yığın** seçersen (Java 21 + Spring Boot vb., bkz. [Hedef yığın](#hedef-yığın)) ajanlar onunla çalışır. Seçmezsen ve fikir ya da kararların başka bir şey söylemiyorsa şu yığın:

| Katman | Teknoloji | Klasör | Kim yazar |
|---|---|---|---|
| Frontend | Vite + React + TypeScript (`base: "./"`, önizleme alt yoldan açılır) | `kod/frontend/` | Yazılımcı FE |
| Backend | Node.js 20+ + TypeScript (ESM); iş mantığı saf fonksiyonlarda | `kod/backend/` | Yazılımcı BE |
| BE testleri | Vitest | `kod/testler/be/<kalem>/*.test.ts` + `test-be.sh` | Test Otomasyon (kalem kalem kilitli) |
| FE testleri | Playwright (chromium, `vite preview` üzerinde) | `kod/testler/fe/<kalem>/*.spec.ts` + `test-fe.sh` | Test Otomasyon (kalem kalem kilitli) |
| Tasarım | bağımlılıksız tıklanabilir HTML prototip | `kod/tasarim/` | UX (kilitli) |

- Ajanlar npm'i her zaman kendi klasörleri için `--prefix` ile çalıştırır (`npm --prefix backend install`). İzinli komutlar kartlarda bu biçimde tanımlı; gerisi reddedilir.
- `kod/package.json` Kovan'ın koyduğu boş bir köktür: yanlışlıkla `kod/` içinde çıplak `npm install` çalışırsa npm üst klasöre, Kovan'ın kendi `package.json`'ına çıkmaz.
- İlk test koşumunda npm paketleri ve Playwright'ın chromium'u iner; test süre sınırları buna göre geniş tutuldu.
- Arayüzde **UX prototipi** ve **Frontend (build)** önizleme düğmeleri, sandbox'ta yeni sekmede açılır.

### Hedef yığın
Yeni fikirde seçersen karar defterine yazılır ve bütün ajanlar ona uyar. Seçmezsen mimar önerir.

| Seçenek | Ne zaman |
|---|---|
| Java 21 + Spring Boot (Maven) | yaygın LTS; para ve oran BigDecimal, iş mantığı saf domain'de (hexagonal) |
| Java 25 + Spring Boot (Maven) | yeni LTS'e geçtiysen |
| Java 21 + Spring Boot + Temporal | iş uzun, çok adımlı ve kesintide kaldığı yerden sürmesi gerekiyorsa |
| Java 17 + Spring Batch (Oracle) | milyonlarca kayıtlı gün sonu işi; chunk, partitioning ve yeniden başlatma kararlarını mimar rakamla verir |
| Java 17 + Spring Boot REST (Oracle) | çevrim içi servis: DTO, doğrulama, hata biçimi, idempotency, MockMvc testleri |
| Node.js + TypeScript | Kovan'ın varsayılanı |
| Başka bir yığın | serbest metin, ör. "Java 17 + Spring Boot 3, Gradle" |

Java'da ajanlar Maven ya da Gradle ile derler ve test eder; ilk koşumda bağımlılıklar iner, internet ya da kurumun Maven deposu gerekir.

**Temporal ne zaman gerekir?** Temporal, uzun süren ve adım adım ilerleyen işlerin (gün sonu gibi) kesintide kaldığı yerden sürmesini, yeniden denemeyi ve zaman aşımını altyapıya bırakır. Hesaplamanın kendisini değil, akışın dayanıklılığını çözer. Bu yüzden bir hedef yığın seçeneği olarak duruyor: hesap yine saf Java'da kalır, Temporal yalnızca akışı yönetir. Kurumunda Temporal kümesi yoksa düz Spring Boot ve idempotent adımlarla başlamak daha az iş çıkarır.

---

## Büyütmek

- **Yeni ajan:** `ajanlar/` içinde bir kartı kopyala, düzenle, Kovan'ı yeniden başlat. Yerelde çalışsın istersen `motor: qwen-yerel` yaz. Ne zaman soru soracağını kartın "Ne zaman insana sorarsın" bölümünde anlat.
- **Ajan başına farklı yerel model:** kartta `yerel_model: qwen3.6:27b` gibi bir satır ekle.
- **Yeni akış:** bir YAML'ı kopyala. Aşama ekle, `dogrulama` altına inceleyen ya da komut ekle, `yazabilir` ile yazma alanını ver.
- **Kalem adımları:** `tur: kalemler` aşamasındaki `adimlar` her kalem için tekrarlanır. Yer tutucular: `{kalem}` (P1), `{kalem_kucuk}` (p1), `{baslik}`, `{kapsam}`, `{kabul}`, `{bagimli}`, `{gelistirici}`, `{alan}` (backend), `{taraf}` (be). Bir onaycıyı yalnızca bir taraftaki kalemlerde çalıştırmak için `taraf: fe`.
- **Onay kapısı ve Büyük Birader:** aşamaya `kapi: true` yazarsan "Planlama aşamalarında" seçiliyken o aşamanın sonunda kararlar sana gelir. Akışın başına `buyuk_birader: false` yazarsan o akışta Büyük Birader çalışmaz. Kapı ya da Büyük Birader açıkken her ajan çıktısının sonunda `kovan-ozet` bloğu istenir ve sistemce denetlenir. Blok eksik ya da bozuksa Kovan aşamayı reddetmeden önce aynı ajana araçsız, kısa bir ek çağrı yapar (aşama başına turda bir kez): ajan yalnızca bloğu yazar, blok belgenin sonuna eklenir. Ek çağrı da başaramazsa bulgu ajana döner.
- **Mevcut proje akışı** (`kaynak: proje`): ilk aşama `tur: kesif` olmalı. `kosul: { boyut: [orta, buyuk], taraf: [fe] }` aşamayı yalnızca o işlerde koşturur; `tur: kontrol` ajansız bir komut aşamasıdır; komut doğrulayıcısında `dizin: proje` komutu proje kökünde, `beklenen: kirmizi` ise "başarısız olmalı" diye koşturur. Yer tutucular öneri kartından dolar: `{test_komutu}`, `{yazma_alani}`, `{test_alani}`. Kod yazan her aşamada `yazabilir` zorunludur.
- **Atlanabilir onaycı:** `atlanabilir: true` olan onaycı, fikir için bir kez "kapsam dışı" dediyse sonraki aşamalarda çağrılmaz (Mevzuat böyle). Tur sınırında projenin sahibi de onu bu fikirde devreden çıkarabilir; bu yüzden bu bayrağı güvenlik, test ya da eşdeğerlik onaycısına verme.
- **Kural:** Yeni bir ajanı, ölçtüğün bir hata türünü yakalamak için ekle. Her yeni devir bağlam kaybı, süre ve maliyet getirir. (Büyük Birader bu kuralın bilinçli istisnası: aşamalar arası tutarlılığa bakan başka kimse yok. Vetolarının kaçının haklı çıktığını `belgeler/birader-defteri.md`'den izle.)

---

## Junior sınavı

Kovan'ın, kıdemlinin junior'a vereceği işleri ne kadar tutarlı bitirdiğini ölçen görev seti: 19 görev (5'i zor), dört beceri
(hata düzeltme, yeni özellik, sıfırdan küçük iş, koda atıflı soru). Kovan'da yapılan bir değişikliğin işe yarayıp
yaramadığı, aynı görevler önce ve sonra koşularak anlaşılır.

```
görev (istek + başlangıç projesi) ──▶ Kovan ──▶ sonuç ──▶ hakem (gizli test, cevap anahtarı) ──▶ rapor
                                        ▲
                             vekil kıdemli: sorularda önerileni seçer, durakları sayar
```

- **Hakem koddur.** Kod görevinde gizli testleri koşar; soru görevinde cevaptaki formu anahtarla karşılaştırır ve
  atıfların gerçek satırlara gittiğini denetler. Ajanın ne dediğine değil, sonuca bakar.
- **Geçti** demek: hakem geçirdi ve Kovan işi kendi başına bitirdi. Rapor ayrıca tutarlı başarıyı (aynı görevin her
  denemede geçmesi), erken zaferi (Kovan "bitti" dedi ama hakem kırmızı), durak sayısını, çağrı ve token'ı verir.
- **Sınav kendi kendini sınar.** `npm test` her görevde başlangıç durumunun kırmızı, örnek çözümün yeşil olduğunu
  model koşturmadan doğrular.

```bash
npm run sinav -- --mod deneme
```

Sınanan sistem `--hedef` ile seçilir: `cekirdek` (varsayılan) görevleri yalın [Proje ile çalış](#proje-ile-çalış-iş-kartı-test-kod)
akışında, `bugunku` onay kurullu proje akışında ve Mini'de koşar. Aynı görevleri ikisinde koşup raporları karşılaştırmak,
yalın akışın işe yarayıp yaramadığını söyler.

Deneme modu token harcamaz ve yalnızca boru hattını sınar. Gerçek modelle koşu (`--mod claude`, `yerel`, `hibrit`)
token ya da saat harcar; `--gercek` verilmeden başlamaz. Koşu canlı Kovan'a dokunmaz: kendi klasöründe
(`sinav-sonuc/<zaman>-<hedef>-<mod>/`) ayrı bir Kovan kurar, port açmaz.

Görev biçimi, hakemin kuralları, vekil kıdemli, yeni görev eklemek ve bilinen sınırlar: [`sinav/BENIOKU.md`](sinav/BENIOKU.md).

---

## Kovan'ı geliştirmek

| Komut | Ne yapar |
|---|---|
| `npm start` | Sunucuyu başlatır (`arayuz/dist`'i sunar) |
| `npm run deneme` | Aynısı; yeni fikirlerde varsayılan mod deneme |
| `npm run gelistir` | Vite geliştirme sunucusu (5173), API istekleri çalışan Kovan'a (8765) gider; arayüzde anında yenileme |
| `npm run build` | Arayüzü `arayuz/dist`'e derler |
| `npm test` | Vitest: akışlar, sınırlar, motorlar, HTTP güvenliği, sınav kâğıdının kendi sınaması |
| `npm run sinav -- --mod deneme` | [Junior sınavı](#junior-sınavı): görevleri Kovan'a verir, sonucu hakeme götürür, rapor yazar. `--liste` görevleri sayar |
| `npm run typecheck` | Sunucu ve arayüz için TypeScript denetimi |

Testler gerçek `claude`'u ya da bir LLM'i çağırmaz: `sunucu/test/yardimci/sahte-claude.mjs` gerçek CLI'ın JSON çıktısını taklit eder; yerel motor testleri sahte bir Ollama, kurum LLM'i testleri sahte bir OpenAI uyumlu sunucuyla koşar.

Claude Code ile geliştiriyorsan proje kuralları ve yapı `CLAUDE.md`'de; kişisel notların için `CLAUDE.local.md` aç (repoya girmez).

---

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| "Node.js eski" | [nodejs.org](https://nodejs.org)'dan LTS sürümünü (22+) kur |
| "Paket kurulumu başarısız" | İnternet bağlantını kontrol et; Terminal'de `npm install` çalıştırıp hatayı gör |
| "Çalışan bir fikir silinemez; önce durdur." | Fikir ekranında **Durdur**, sonra **Sil** |
| "İstem modelin bağlamına sığmıyor" | Yerel ya da kurum modelinin bağlamı bu aşamanın girdisine yetmiyor; Kovan istemi kırptırmak yerine durdu. Daha büyük bağlamlı model kullan (motor ayarında `baglam_token`'ı da güncelle) ya da aşamayı Hibrit modda Claude'a ver |
| İş kalemi tur sınırında ve yazılımcı "Test şüphesi" bildiriyor (kilitli testin kendisi hatalı) | **Kabul testine geri gönder**'i seç ve testte neyin yanlış olduğunu nota yaz. Kalemin kabul testi notla yeniden açılır, Test Otomasyon düzeltir, onay kurulu bakar, test yeniden kilitlenir; yazılan kod korunur ve iş kalemi yeniden doğrulanır. Kilitli testi elle değiştirme: Kovan geri alır |
| "Deneme yalnızca kabul kapısında yapılabilir" | Dene, iş bitip kararını beklerken açıktır. İş sürerken ya da kabul edildikten sonra kapalıdır |
| "Deneme komutu yok" | İş kartında deneme komutu onaylanmadı. Teslim ekranındaki Dene bölümünde komutu yaz ve kaydet |
| "Bu işte henüz yama yok; yama teslimde çıkar" | Değişiklikler, iş teslim kapısına gelince görünür. Soru işinde (kod değişmez) ve sıfırdan başlayan akışlarda yama yoktur |
| Değişiklikler bölümünde "bir kısmı gösterilmiyor" | Yama gösterim sınırını aştı (dosya başına 1.500, toplam 6.000 satır). Tamamı `cikti/degisiklik.patch` dosyasında; **Yamayı aç** ile klasörü aç |
| "Ders yalnızca teslim kapısında ya da iş tamamlandıktan sonra kaydedilebilir" | İş sürerken retro henüz derlenmedi. Teslimi bekle |
| "Bu iş bir proje klasörüyle başlamadı; dersin taşınacağı bir proje yok" | Boş projeyle başlayan işte proje belleği yoktur. Dersi, yamayı uyguladığın klasörle başlatacağın sonraki işte yaz |
| "Bu projede 40 ders var" | Proje belleği dolu. Teslim ekranında "Bu projenin dersleri" altından işe yaramayanları sil |
| "Ders tek cümlelik bir kural olmalı" | Ders boş ya da 300 karakterden uzun |
| Dene "Süre sınırında durduruldu" | Komut 30 sn'de bitmedi. Komut girdi bekliyor olabilir (girdiyi yaz) ya da sürekli çalışan bir servis olabilir; servis denemesi henüz yok |
| Teslim özetinde "bu ölçütü sınayan test bulunamadı" | O ölçütün etiketini (`K3` gibi) taşıyan test yok. Ölçüt test edilmemiş olabilir: notunla **Geri gönder** ya da yamayı incele |
| "Belge bütünlüğü: GEÇERSİZ" | Ajan revizyonda belgeyi kısmen ya da baştan yazdı; önceki sürüm geri kondu, bulgu ajana döndü. Genelde sonraki turda düzelir |
| "No test files found" ve altında `include: sunucu/test/**/*.test.ts` | Projenin Vitest'i ayar dosyasını üst klasörlerde arıyor ve Kovan'ın kendi `vitest.config.ts`'ini buluyordu. Kovan artık her fikrin klasörüne aramayı durduran boş bir `vitest.config.mjs` koyar; bu sürümden önce başlamış fikirde de ilk test komutundan önce konur |
| "Kırmızı (çıkış kodu 0, ama "Test Files  2 failed")" | Test betiği hatayı yutuyor (`\|\| exit 0`, `\|\| true`). Kovan çıktıdaki başarısız testi esas alır; betiği düzelttir |
| Mevzuat, kişisel veri olmayan bir işte her turda rıza metni istiyor | Tur sınırında **Bu fikirde devreden çıkar: Mevzuat ve Uyum**'u seç; istersen nedenini nota yaz (ör. "bu işte kişisel veri yok"). Seçenek yalnızca kapsamı yoksa atlanabilen onaycılarda görünür. Sonraki fikirlerde Yeni fikir formunun **Onay kurulu** bölümünde baştan işaretle |
| "baştan devreden çıkarılamaz" | Yalnızca akışta `atlanabilir: true` olan onaycılar (hazır akışlarda Mevzuat) çıkarılabilir; Mini'de çıkarılacak onaycı yok |
| "Süre sınırı aşıldı ... N yanıt istek başına sınırda kesildi" ya da "Modelin yanıtı ... içinde N kez bitmedi" | Model bitmeyen bir yanıt üretiyor (düşünme döngüsü ya da tekrar). Düşünen modelde motor ayarına `dusunme: false` yaz; olmuyorsa daha büyük model dene. Yavaş bir makinede yanıtlar gerçekten uzun sürüyorsa `istek_sure_dk`'yı büyüt |
| "Yanıt token sınırında kesildi" | Yanıt 8.192 token'ı (düşünme dahil) aştı. Düşünen modelde önce `dusunme: false` dene; belge gerçekten uzunsa motor ayarında `en_fazla_token: 16384` yaz |
| Süre aşımı mesajında "bilgisayarın uykuda geçirdiği N dk sayılmadı" | Bilgi: uyku sınıra sayılmadı, süre uyanıkken doldu. Asıl neden mesajın başında |
| `dusunme: false` ile "Sunucu isteği reddetti (HTTP 400)" | Sunucu `reasoning_effort` ya da `chat_template_kwargs` alanını tanımıyor; `dusunme` satırını kaldır |
| Onaycı ufak şeyler için aşamayı durduruyor | Bu sürümde yalnızca ÖNEMLİ bulgu durdurur; KÜÇÜK bulgular not olarak geçer. Onaycı önem yazmadıysa bulgu önemli sayılır; bu tekrarlıyorsa modelin inceleme kurallarına uymadığını gösterir (küçük yerel modellerde görülür) |
| "Hüküm (UYGUN/DIKKAT/VETO) okunamadı" (yerel ya da kurum motorunda) | Bu sürümde giderildi: hüküm modelin yazdığı JSON'daki `hukum` alanından okunur |
| "ADR biçimi: GEÇERSİZ" | Mimar'ın `kovan-adr` bloğu eksik ya da bozuk; sistem bulguyu mimara geri gönderir, genelde bir sonraki turda düzelir. Tur sınırına gelirse bulgulardaki maddeye bak (ör. "en az iki seçenek olmalı", "'calisma_bicimi' alanında bir ADR yok") |
| Windows: "Proje dosyaları bu dosyanın yanında değil" | `Baslat.cmd` zip açılmadan içinden çalıştırıldı ya da tek başına başka yere kopyalandı. Zip'e sağ tıkla, **Tümünü ayıkla**; çıkan klasördeki `Baslat.cmd`'ye çift tıkla |
| Windows: "Proje klasörüne geçilemedi" | Klasöre erişilemiyor (ör. kopmuş ağ sürücüsü). Klasörü yerel diske al, oradan çalıştır |
| Windows paketi: "Paket dosyaları bu dosyanın yanında değil" | Paketin `Baslat.cmd`'si zip açılmadan içinden çalıştırıldı ya da `node` ve `uygulama` klasörleri olmadan başka yere taşındı. Zip'e sağ tıkla, **Tümünü ayıkla**; klasörü taşıyacaksan bütün olarak taşı |
| Windows paketi: "Paket klasörüne geçilemedi" | Klasöre erişilemiyor (ör. kopmuş ağ sürücüsü). Zip'i yerel diskte bir klasöre çıkar, oradan çalıştır |
| Windows paketi: "Paketteki Node çalıştırılamadı" | `node\node.exe` çalışmıyor: kurumun güvenlik yazılımı engelliyor olabilir (BT'ye danış) ya da dosya eksik indi (zip'i yeniden indirip aç). `Baslat.cmd denetle` aynı denetimi Kovan'ı açmadan yapar |
| Paket üretilemedi (`ci/paketle.mjs`) | Mesaj nedeni söyler: arayüz derlenmemiş ya da eski (`npm run build`), `npm ci` başarısız (npm paket deposuna erişim), git yok (pakete yalnızca izlenen dosyalar girer), Node'un lisans dosyası yok, pakette çok uzun ya da ASCII dışı bir yol var |
| Windows: "Node.js bulunamadı" | Node.js 22 LTS gerekli; kurum bilgisayarında BT'den ya da yazılım kataloğundan iste. Kurulduysa komut isteminde `node -v` ile dene |
| Windows: "UYARI: bash bulunamadı" | Kovan açılır; kod işlerinde testler koşmaz. Git for Windows gerekir (kurumda BT'den iste) |
| Windows: "bulunan bash WSL'in" | WSL'in bash'i Windows'taki Node'u görmeyebilir; Git for Windows'un bash'i gerekir |
| Windows: "Paket kurulumu başarısız" | İnternet ya da kurumun npm aynası yok. `npm config get registry` ile bak; kurumda ayna adresini BT verir |
| "Port 8765 kullanımda" | Kovan zaten açık olabilir; değilse `kovan.yaml`'da `port`'u değiştir |
| "Yerel hazır değil: Ollama'ya ulaşılamadı" | Ollama uygulamasını aç |
| "Model indirilmemiş" | `Ollama-Kur.command`'ı yeniden çalıştır ya da `ollama pull qwen3-coder:30b` |
| Qwen saçmalıyor ya da araçları yanlış kullanıyor | Ollama bağlam uzunluğu en az 64k mı? Değilse en sık sebep bu |
| Qwen hep tur sınırına takılıyor | **Bu aşamayı Claude'a devret** ya da akışta `en_fazla_tur`'u artır; daha büyük model dene |
| "claude oturumu açık değil" | Terminal'de bir kez `claude`, giriş, sonra **Tekrar dene** |
| "Kullanım limitine takıldı" | Limit sıfırlanınca **Tekrar dene**. `paralel_fikir: 1` kalsın; küçük işlerde **Mini** kullan |
| Ajanlar çok soru soruyor | Ortak karar açık mı (`ortak_karar.acik`)? `en_fazla_soru_turu`'nu düşür ya da `ajan_sorulari: false` yap |
| Ekip hep anlaşamıyor, sorular bana geliyor | `ortak_karar.kural: cogunluk` yap ya da kurula üye ekle (`ortak_karar.kurul`) |
| "Teslim planı okunamadı" | Proje Yöneticisi `kovan-plan` bloğunu bozuk yazmış; "Notumla geri gönder" ile teslim planına döndür |
| "API anahtarı yok: ... ortam değişkeni boş" | En kolayı: **Ayarlar** ekranından gir. Ya da Kovan'ı başlattığın kabukta değişkeni ayarla; Finder'dan çift tıklayınca kabuk ayarları gelmez |
| "Bu makinede işletim sistemi kasası yok" | Windows'ta ya da `secret-tool` kurulu olmayan Linux'ta kalıcı kayıt yok; anahtar yalnızca bellekte durur. Linux'ta `libsecret-tools` paketini kur |
| "macOS Anahtar Zinciri'ne yazılamadı" | Anahtar Zinciri kilitli olabilir; aç ve tekrar dene. Anahtar tırnak ya da ters bölü içeriyorsa kalıcı kaydetmeden kullan |
| "API anahtarı reddedildi (HTTP 401)" | Anahtarı ve `anahtar_basligi`'nı kontrol et (ör. ağ geçidi `api-key` ya da `x-api-key` bekliyor olabilir) |
| "sertifikası doğrulanamadı" | İç ağ sertifikası kurumun kök sertifikasıyla imzalı: `ca_dosyasi` ile PEM dosyasını ver |
| "Model sunucuda yok" | `model` değeri `GET /v1/models`'taki `id` ile birebir aynı olmalı |
| Kurum LLM'inde ajan araç çağırmıyor, düz metin yazıyor | Sunucuda tool calling kapalı olabilir; `arac_bicimi: metin` dene ya da vLLM'i `--enable-auto-tool-choice --tool-call-parser qwen3_coder` ile aç |
| "Kaynak çok büyük" | Yalnızca taşınacak işin klasörlerini ver; sınır 5.000 dosya, toplam 200 MB |
| "Proje çok büyük" | İşin geçtiği modülün klasörünü ver; sınır 5.000 dosya, toplam 200 MB (derleme çıktıları ve bağımlılıklar sayılmaz) |
| "Proje klasörü bulunamadı" / "Proje yolu bir klasör olmalı" | Projenin bu makinedeki kökünü ver; tek dosya ya da zip değil, klasör |
| "Baz çizgisi: projenin testleri işe başlamadan kırmızı" | Proje zaten kırık ya da komut bu makinede çalışmıyor. **Test komutunu değiştir** ile komutu daralt (ör. `mvn -q test -pl hesap-modulu`) ya da kurulum ekle (`npm ci && npm test`); ayrıntıdaki çıktıya bak |
| "Önce kırmızı: YEŞİL (kırmızı bekleniyordu)" | Yeni test bugünkü kodda geçiyor: ya isteneni yakalamıyor ya da test komutun yeni testin klasörünü koşmuyor. Tur sınırına gelirse test komutunu ve öneri kartındaki test alanını kontrol et |
| "İş önerisi: GEÇERSİZ" | Keşfin `kovan-is` bloğu eksik, yazma yolu `proje/` dışında ya da projede karşılığı yok; sistem bulguyu keşfe geri gönderir, genelde sonraki turda düzelir |
| "Karar özeti: GEÇERSİZ" | Ajan çıktısının sonuna `kovan-ozet` bloğunu yazmamış ya da eksik yazmış, Kovan'ın kısa ek çağrısı ("Karar özeti (ek çağrı)" adımı) da bloğu yazamamış; bulgu ajana döner, genelde sonraki turda düzelir. Zayıf bir yerel modelde tekrarlıyorsa daha büyük model dene ya da o fikirde onay kapılarını "Yalnızca sonda" yapıp `buyuk_birader: false` ile Büyük Birader'i kapat (özet o zaman istenmez) |
| "Büyük Birader ... aşamasını N. kez veto etti" | Veto sınırı doldu, karar sende. Bulguyu oku: haklıysa **Bir tur daha**, değilse **Olduğu gibi kabul et**. Sık oluyorsa `en_fazla_veto`'yu düşür ya da kartındaki veto ölçütlerini daralt |
| "Büyük Birader ... aşamasını değerlendiremedi" | Modeli cevap vermedi ya da hükmü okunamadı. **Tekrar dene** ya da **Bu aşamada Büyük Birader olmadan devam et**; sonraki aşamalarda yine bakar |
| "Kanıtsız veto" notu | Büyük Birader veto etti ama dayanak göstermedi; sistem hükmü Dikkat'e düşürdü ve aşamayı geri çevirmedi |
| Kapıda "neyin değişmesini istediğini yaz" | **Değiştir** seçtin ama not yazmadın; ajan neyi değiştireceğini notundan öğrenir |
| "Fikir çalışırken soru sorulamaz" | Ajana soru yalnızca fikir beklerken, durdurulmuşken ya da bittiğinde sorulur; kapıyı bekle ya da **Durdur** |
| Her aşamada durup bana soruyor, çok yavaş | Fikrin sayfasında **Onay kapıları**'nı "Yalnızca sonda" yap; sonraki aşamalardan itibaren geçerli olur |
| "Küçük iş tek tarafta olur" | Kartta boyutu küçük seçtin ama keşif iki tarafı (BE ve FE) öneriyor; boyutu orta seç ya da yazma alanını onaylamayıp tek tarafa indirmesini iste |
| "Test komutu tek satır ve en fazla 300 karakter olmalı" | Komutu tek satırda yaz; uzun kurulumları projedeki bir betiğe taşı (ör. `bash test.sh`) |
| Yama uygulanmıyor (`git apply` hata veriyor) | Proje, Kovan'a verdiğin halden sonra değişmiş olabilir: `git apply --3way` dene ya da işi güncel klasörle yeniden başlat. `OKU.md`'deki "yamaya girmeyenler"i elle kopyalamayı unutma |
| Keşif "UTF-8 olmayan dosyalar" diyor | Proje envanterinde listelenir; ajan bu dosyaları değiştirirse yamaya girmez, `cikti/dosyalar/` altında ayrıca çıkar. Kodlamayı gözle kontrol et |
| "Kaynak atıfları: GEÇERSİZ" | Analist olmayan bir dosyaya ya da satıra atıf vermiş; sistem aşamayı onay kuruluna göndermeden düzeltmeye döndürür. Tekrarlıyorsa tur sınırında karar ver |
| Hepsi yerel'de analiz zayıf, tur sınırına takılıyor | Daha büyük yerel model (32 GB+ bellekte `qwen3-coder:30b`), daha küçük kaynak (tek iş), akışta `en_fazla_tur`'u artır |
| Java'da Maven bağımlılıkları inmiyor | İlk test koşumu bağımlılıkları indirir; kurum ağındaysan `~/.m2/settings.xml`'de kurumun deposunu tanımla |
| FE testleri ilk seferde uzun sürüyor | `test-fe.sh` Playwright'ın chromium'unu kuruyor (bir kerelik) |
| "İzin reddi" görüyorsun ve o komut gerçekten gerekli | Kartın `izinli_komutlar` listesine ekle |
| Ajanın ne gördüğünü merak ediyorum | Zaman çizelgesinde adıma tıkla, ya da `calisma/F-xxx/gunluk/adim-N.json` |
| Harita: "Proje klasörü bulunamadı", "Proje yolu bir klasör olmalı" ya da "Projenin bu makinedeki klasörünü yaz" | Proje klasörü alanındaki yolu kontrol et; projenin kök klasörünü ver (dosya değil) |
| Harita: "Proje harita için çok büyük" ya da "Proje klasöründe okunabilir dosya bulunamadı" | Sınır 5.000 dosya ve 200 MB (bağımlılık ve derleme klasörleri sayılmaz): işin geçtiği modülün klasörünü ver. İkincisinde klasörde yalnızca okunmayan dosyalar var (sır, ikili, kilit dosyası) |
| Harita: "Proje klasörü Kovan'ın çalışma klasörünü içeriyor" | Çok üst bir klasör seçilmiş (ör. ev klasörü); yalnızca projenin kendi klasörünü ver |
| Harita: "Bu projenin haritası zaten çıkarılıyor" ya da "Şu an başka bir projenin haritası çıkarılıyor" | Aynı anda tek harita koşusu var. Bitmesini bekle ya da o projenin panelinden **Durdur** |
| Harita: "Bu proje için süren bir harita koşusu yok" | Koşu sen **Durdur**'a basmadan bitmiş; paneldeki son durum geçerli |
| Harita: "Harita güncel: okunacak yeni ya da değişmiş dosya yok" | Yapılacak bir şey yok; proje değişince **Haritayı güncelle** görünür |
| Harita: "Art arda 3 model çağrısı başarısız oldu" ya da koşu hatayla kesildi | Üst çubukta motor hazır mı, kullanım limiti doldu mu bak. Çıkan notlar durur; düzelince **Haritayı güncelle** kaldığı yerden sürer |
| Harita: "N dosyanın notu çıkarılamadı" | Model o dosyalar için notu istenen biçimde yazmadı. **Haritayı güncelle** yalnızca onları yeniden dener; küçük yerel modelde sık oluyorsa **Ajanlar** ekranında Haritacı'ya daha güçlü bir model seç. Günlük: `calisma/.bellek/<proje>/harita-gunluk.jsonl` |
| "Proje haritası için ajanlar/haritaci.md gerekli; kartı geri koy." | Haritacı'nın kartı silinmiş ya da adı değişmiş; dosyayı geri koy ve Kovan'ı yeniden başlat |
| Sınav: "... modunda gerçek model çağırır: token ya da saat harcar" | Deneme dışındaki modlar onay ister: komuta `--gercek` ekle. Boru hattını denemek için `--mod deneme` yeter |
| Sınav: "Böyle bir görev yok", "Bilinmeyen beceri" ya da "Bilinmeyen hedef" | `npm run sinav -- --liste` görevleri ve becerilerini gösterir; hedef `cekirdek` ya da `bugunku` olur |
| "Kırmızı, ama geçersiz: test kendi hatasıyla yüklenemiyor" | Kabul testi yüklenemiyor (sözdizimi, kütüphanede olmayan ad, kurulu olmayan paket); test yazarına hatayla döner, kendiliğinden düzelir. Tur sınırına gelirse test komutunu ve projede kurulu test araçlarını kontrol et |
| "Kilitli kabul testi kendi hatası yüzünden yüklenemiyor" (başlık: Kilitli test yüklenemiyor) | Kod aşamasında kilitli test yüklenemiyor; kod bunu düzeltemez. **Kabul testine geri gönder** seç ve notuna ekrandaki hatayı yaz (ör. "node:test'te expect yok; node:assert/strict kullan"); test düzelir, kod korunur |
| "'Kod' aynı hatayı iki tur üst üste üretti; ilerleme yok" (başlık: Aynı hata iki kez) | Yalın akışta ajan aynı kırmızı sonucu iki kez üretti. Ekranda denenenler ve son hata var: notunla **Bir tur daha** ver (ne denemesini istediğini yaz) ya da durdur. Yazılımcı kilitli testin hatalı olduğunu bildirdiyse ekranda bildirimi ve **Kabul testine geri gönder** seçeneği de vardır: testte neyin yanlış olduğunu yaz; test düzeltilir, kod korunur |
| "Testte neyin yanlış olduğunu not olarak yaz; Test Otomasyon bu notla düzeltir." | **Kabul testine geri gönder** notsuz seçildi. Kilitli test senin gerekçenle açılır; bir cümle yeter (ör. "küçük tutarda son taksit 34 olmalı") |
| "tur: soru yalnızca 'Proje ile çalış' akışında geçerli" | Onay kurullu proje akışında ajan işi soru saydı. Bu akışta soru türü yok; soruyu **Proje ile çalış** ile sor ya da isteği bir değişiklik olarak yaz |
| "... akışı projenin klasörüyle başlar: projenin bu makinedeki yolunu yaz ya da boş projeyle başla" | Proje ile çalış'ta ya bir klasör ver ya da **Boş projeyle başla**'yı işaretle |
| "... akışı boş projeyle başlamaz" | Boş proje yalnızca Proje ile çalış başlangıcında var; ekip akışları fikir metniyle başlar |
| İş kartı geri dönüyor: "kabul boş" ya da "kabul bir liste olmalı" | Ajan kabul ölçütlerini listelemedi; kendi düzeltir. Yerel modelde tekrarlıyorsa isteği daha kesin yaz (ne olunca bitmiş sayılacak) |
| Akış dosyası yüklenmiyor: "yalın akışta onay kurulu, ara kapı ... olmaz" | `yalin: true` akışta hakem yalnızca komut ve sistem denetimidir; onaycı istiyorsan akıştan `yalin: true` satırını kaldır |
| Sınav: "atlandı: bu makinede javac yok" | Java görevleri JDK 17+ ister; kurulu değilse atlanır ve başarısız sayılmaz. JDK kurunca yeniden koş |
| Sınav koşusu yarıda kesildi (kota, kapanan bilgisayar) | Aynı komutu `--devam <koşu klasörü>` ile ver: biten denemeler yeniden koşmaz. Sonuç her denemeden sonra `sonuc.json` ve `rapor.md` dosyalarına yazılır |
| Sınav: "Bu klasördeki koşu ... hedefi ve ... moduyla yapılmış" | `--devam` ile sürdürülen koşu ilk koşuyla aynı `--hedef` ve `--mod` ile verilmelidir |
| Sınav: "Sınav görevleri hatalı" | `sinav/gorevler/<id>/gorev.yaml` eksik ya da yanlış; mesaj hangi alanın neden reddedildiğini yazar |
| Sınavda bir deneme "tur_siniri", "hata" ya da "butce" ile bitti | Kovan o işte insana ihtiyaç duydu; vekil kıdemli kurtarmaz ve deneme kalır. Ayrıntı `sinav-sonuc/.../calisma/F-xxx` altında |

Kullanım sütunu Claude Code'un tahminidir. Abonelikte faturalanmaz ama kullanım limitinden yer. Yerel adımlarda sıfırdır.

---

## Yol haritası

- [x] Ajanlar takıldıkları yerde seçenekli soru sorar; karar defteri
- [x] Vite + React arayüz, Node.js + TypeScript sunucu
- [x] Ortak karar: sorular önce ekipte oylanır
- [x] Derin planlama: teslim planı, iş kalemleri, kalem başına kabul testi
- [x] Gelişim önerileri, gelişim defteri ve yeni sürüm
- [x] Tek tık Ollama kurulumu
- [x] Replatform akışı (v0.5; sonra kaldırıldı: yeniden yazma artık "Proje ile çalış" içinde istenen işlerdir)
- [x] Hepsi yerel modu: kod ve belgeler makineden çıkmaz
- [x] Kurum içi LLM: OpenAI uyumlu motor, Kovan'ın kendi ajan döngüsü, repo dışından ayar dosyası
- [x] Mimari karar kayıtları (ADR): seçenekli, makineyle denetlenen, kodda kilitli
- [x] Mevcut proje üzerinde iş: hata, özellik, entegrasyon; keşif ve öneri kartı, baz çizgisi, önce kırmızı test, yama çıktısı
- [x] Büyük Birader: her aşamanın sonunda işin tamamına bakan, kanıtla veto edebilen göz
- [x] Aşama sonu onay kapıları: karar özeti madde madde, mimari seçim sende; ajanla konuşma ve karara bağlama
- [x] Junior sınavı: 19 görev (5'i zor), kod hakem (gizli test, cevap anahtarı), vekil kıdemli, tutarlı başarı raporu
- [x] Proje ile çalış (yalın akış): iş kartı ve kabul ölçütleri, kurulsuz döngü, beklenen/görülen geri bildirim, aynı hata çıkışı, kanıt paketi, boş proje
- [x] Junior sınavının gerçek modelle ilk ölçümü: yalın akış, Claude, 14 görev x 3 deneme (41/42)
- [x] Ölçümün gösterdiği düzeltmeler: aynı hata durağında kabul testine geri gönderme, "kilitlenirken kırmızı değildi" işareti, soru yolu, iş kartında serbest metnin YAML'ı bozmaması, çıkış kodunu yazan test betiği
- [x] Yerel modelle ilk uçtan uca koşunun gösterdikleri: kırmızı özette fırlatılan hata, sınır notlarından bağımsız hata imzası, testin kendi yükleme hatası (önce kırmızıda geçersiz, kod aşamasında hemen sana), teslimde kabul ölçütleri ve geçen testler
- [x] Düzeltmelerin küçük yeniden ölçümü (8 deneme): soru yolu ve test betiği çalıştı
- [x] Teslimde dene: ölçüt ↔ test eşlemesi (K1, K2 …), onaylı deneme komutu geçici kopyada, kanıt paketinde denemeler; test komutu, deneme ve `claude` CLI'ı (Claude, Ollama motorları) anahtarsız ortamda
- [ ] Teslimde dene, devamı: yalın akışta HTML önizleme, modül işinde deneme betiği, port açan servis denemesi
- [x] Değişiklikleri ekranda görmek: teslimde yamanın satır satır hali (eklenen, silinen), değişen dosyada satır işaretleri
- [ ] Değişiklikler, devamı: iş sürerken canlı fark, satır içi vurgu, yan yana görünüm
- [ ] Kabul testine dönüşün gerçek modelle sınanması (kırmızı tur gerektirir; sınavda vekil kuralı ya da bilerek yanlış test)
- [x] Daha zor sınav görevleri: yanıltıcı mevcut test, belirsiz istek, ortak yardımcı tuzağı, çok dosyalı değişiklik, belgesi koddan ayrışan soru
- [x] Zor görevlerin ilk ölçümü (Claude, birer deneme): 5/5
- [ ] Sınavın hedef modelle (yerel ya da kurum modeli) ölçümü; onay kurullu akışla karşılaştırma (`--hedef bugunku`); zor Java ve PL/SQL görevleri
- [ ] Kanıt paketinde, beklentisi değişen mevcut testlerin ayrıca gösterilmesi
- [x] Küçük modele yardım: küçük projede envanterde bütün dosyalar, örnekli ret mesajları, daha bağışlayıcı iş kartı okuyucusu, biçim kurallarının istemin sonunda olması
- [x] Retro ve dersler (yalın akış): teslimde kayıtlardan derlenen retro, notlarından ders adayı, onayladığın dersin proje belleğiyle aynı projedeki sonraki işe taşınması
- [ ] Bu düzeltmelerden sonra yerel modelle yeniden ölçüm
- [x] Proje haritası: bütün proje bir kez modele okutulur; dosya başına not ve genel bakış proje belleğinde durur ve aynı projedeki işlerin istemine girer; sonra yalnızca değişen dosyalar okunur
- [ ] Proje haritası, devamı: gerçek modelle ölçüm (not kalitesi, süre, işe etkisi), paralel çağrı, bağımlılık grafiği, haritaya soru sorma
- [ ] Proje ekranı: proje ağacı ve harita, dosya ve değişiklik görünümü, işi sohbetten başlatma
- [ ] Bellek, devamı: takılmalardan model önerili ders adayı, dersin denetime çevrilmesi, yinelenme sayacı; soruya atıflı cevap için ayrı yol
- [ ] Motorda kalan replatform kodunun temizlenmesi
- [ ] Büyük Birader'in birden çok fikri birlikte izlemesi; vetolarının isabet oranı raporu
- [ ] Sıfırdan başlangıçta da öneri kartı: Mini, Standart ve Tam yığının tek akışta birleşmesi
- [ ] Mevcut proje işinde yaşayan belgeler: kuralların ve kararların iş iş birikmesi
- [ ] Fikir başına git deposu: tur tur diff ve geri alma
- [ ] Deterministik güvenlik taramaları onay kurulundan önce (`npm audit`, `semgrep`, `gitleaks`)
- [ ] Qwen Code motoru: Qwen modellerini kendi harness'ında çalıştırma seçeneği
- [ ] Fikrin boyutuna göre akışı öneren triage ajanı
- [ ] İş kalemlerinin (P1, P2...) paralel geliştirilmesi
- [ ] Mod karşılaştırma raporu: aynı fikir için Hibrit ve Hepsi Claude; tur, süre, maliyet
- [ ] Paralel koşum aracı: eski ve yeni sistemin aynı günkü çıktısını otomatik karşılaştırma raporu
