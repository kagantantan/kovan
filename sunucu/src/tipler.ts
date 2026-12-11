// Sunucu ile arayüzün paylaştığı tipler. Bu dosya hiçbir şey import etmez: tarayıcı tarafı da kullanır.

export type Mod = "hibrit" | "claude" | "deneme" | "yerel";
export type FikirDurumu = "sirada" | "calisiyor" | "bekliyor" | "tamamlandi" | "durduruldu";
export type BeklemeSebebi = "insan" | "tur_siniri" | "hata" | "butce" | "kesildi" | "ajan_sorusu";
/** Sorunun nereden geldiği: üreten ajan, onaycı, Ürün Sahibi'nin gelişim önerileri, keşfin iş önerisi (öneri kartı) ya da aşama sonu kapısı. */
export type BeklemeKaynagi = "uret" | "inceleme" | "gelisim" | "kesif" | "kapi";
/** Aşama sonu onay kapısı hangi aşamalarda açılır: yalnızca sonda (Kabul), planlama aşamalarında (akışta kapi: true) ya da her aşamada. */
export type Katilim = "sonda" | "planlama" | "her_asama";
export const KATILIMLAR: readonly Katilim[] = ["sonda", "planlama", "her_asama"];

/** Aşamanın belgesinin sonundaki karar özeti (kovan-ozet): kapıda madde madde onaylanır, Büyük Birader önceki aşamaları bunlardan izler. */
export interface OzetMaddesi {
  baslik: string;
  karar: string;
  neden: string;
  alternatif: string;
  tur: "karar" | "varsayim" | "kapsam";
}

/** Büyük Birader: her aşamanın sonunda bütün işe bakıp hüküm verir. VETO aşamayı yazarına geri gönderir. */
export type BiraderHukmu = "UYGUN" | "DIKKAT" | "VETO";
export interface BiraderBulgusu {
  konu: string;
  kanit: string;      // hangi belge ya da aşama, oradaki ifade; kanıtsız veto geçersizdir
  aciklama: string;
}
export interface BiraderDegerlendirmesi {
  asama_id: string;
  asama_ad: string;
  tur: number;
  hukum: BiraderHukmu;
  ozet: string;
  bulgular: BiraderBulgusu[];
  oneri: string;
  zaman: string;
  dusuruldu?: boolean;   // kanıtsız veto sistemce DİKKAT'e düşürüldü
}

/** Kapıda verdiğin onay: hangi aşama, hangi belge (özet), hangi maddeler. Karar defterine girmez; arayüzde görünür. */
export interface OnayKaydi {
  asama_id: string;
  asama_ad: string;
  zaman: string;
  belge_ozeti: string;   // onaylanan belgenin SHA-256'sı: belge değişmediyse kapı yeniden açılmaz
  maddeler: { baslik: string; karar: string }[];
}

/** Ajanla (ya da Büyük Birader'le) konuşma: soru, cevap ve istersen karara bağlanan sonuç. */
export interface SohbetMesaji {
  id: number;
  asama_id: string | null;   // Büyük Birader'e sorulduysa o an bakılan aşama (bağlam için), yoksa null
  hedef: string;             // kart id
  hedef_ad: string;
  soru: string;
  cevap: string | null;
  durum: "bekliyor" | "tamam" | "hata" | "durduruldu";
  zaman: string;
  karar: string | null;      // "Karara bağla" ile deftere yazılan cümle
}
/** kesif: mevcut projede iş önerisi çıkarır, sana sorar. kontrol: ajan yok, yalnızca komut koşar (baz çizgisi). */
export type AsamaTuru = "ajan" | "insan" | "kalemler" | "gelisim" | "kesif" | "kontrol";

/** Mevcut proje üzerinde iş: keşfin önerdiği, senin onayladığın öneri kartı (.kovan/is.json). */
/** soru: kod ya da test değişikliği istemeyen, atıflı cevapla biten iş (yalnızca yalın akışta). */
export type IsTuru = "hata" | "ozellik" | "entegrasyon" | "soru";
export type IsBoyutu = "kucuk" | "orta" | "buyuk";
export interface IsTarafi {
  yazma_alani: string[];   // kod/ köküne göre, proje/ altında: ajanların yazabileceği klasör ve dosyalar
  test_alani: string;      // yeni testlerin yazılacağı ve kilitleneceği klasör
}
export interface IsOnerisi {
  tur: IsTuru;
  boyut: IsBoyutu;
  gerekce: string;
  taraflar: Record<string, IsTarafi>;   // be, fe
  kabul?: string[];                     // kabul ölçütleri: iş bunlar sağlanınca biter (yalın akışta zorunlu; testler bunlardan yazılır)
  deneme_komutu?: string;               // yalın akışta, isteğe bağlı: teslimde işi denemek için komut. Öneriyi ajan yazar; yürürlüğe senin onayınla girer
}
export interface IsKaydi extends IsOnerisi {
  test_komutu: string;     // proje kökünde koşar; sen onayladın
}
/** Teslimdeki bir deneme: onaylı deneme komutu, yamalı projenin geçici kopyasında, senin girdinle koştu (.kovan/denemeler.json). */
export interface DenemeKaydi {
  zaman: string;
  komut: string;
  girdi: string;          // stdin'e gitti
  kod: number;            // çıkış kodu (-1: çalıştırılamadı ya da süre aşımında durduruldu)
  cikti: string;          // stdout ve stderr, sınırlı
  sure_sn: number;
  zaman_asimi: boolean;
  kesildi: boolean;       // çıktı sınırı aşıldı
}

/** Aşamanın hangi işlerde koştuğu (boş alan: her zaman). */
/** Yalın akış, retro: bir aşamada takılınan yer (kırmızı tur, yinelenen hata, sınır ihlali). Kayıtlardan derlenir. */
export interface RetroTakilma {
  asama_ad: string;
  tur: number;
  ne: string;
  kanit: string;
}

/** Yalın akış, retro: projenin sahibinin bir durakta yazdığı not (geri gönderme, tur sınırı). En değerli ders kaynağı. */
export interface RetroDuzeltme {
  zaman: string;
  asama_ad: string | null;
  not: string;
}

export type DersKarari = "bekliyor" | "kabul" | "atildi";

/** Retrodan çıkan ders adayı. Yalnızca projenin sahibi kabul ederse proje belleğine girer. */
export interface DersAdayi {
  id: string;                 // N1, N2 … (nottan); E1, E2 … (elle yazılan)
  metin: string;
  kanit: string;
  kaynak: "not" | "elle";
  karar: DersKarari;
}

/** Proje belleğindeki onaylı ders: aynı projedeki sonraki işlerin istemine girer. */
export interface ProjeDersi {
  id: string;                 // <fikir>/<aday>, ör. F-012/N1
  metin: string;
  kanit: string;
  fikir_id: string;
  eklendi: string;
}

/** Yalın akışta işin retrosu: model yazmaz, Kovan kayıtlardan derler. */
export interface Retro {
  fikir_id: string;
  zaman: string;
  sonuc: "teslimde" | "kabul_edildi";
  sayilar: { ajan_cagrisi: number; kirmizi_tur: number; not: number; sure_sn: number; maliyet_usd: number };
  yuklenen_dersler: string[];   // bu işin istemlerine giren proje derslerinin kimlikleri
  takilmalar: RetroTakilma[];
  duzeltmeler: RetroDuzeltme[];
  ilk_seferde: string[];        // geri dönüşsüz, tek turda biten aşamalar
  adaylar: DersAdayi[];
}

export interface Kosul {
  boyut?: IsBoyutu[];
  taraf?: string[];
}

/** Sistem kararlarında bir seçenek (arayüzde kart olarak görünür). */
export interface Secenek {
  anahtar: string;
  etiket: string;
  aciklama: string;
  onerilen?: boolean;
  tehlikeli?: boolean;
}

export interface SoruSecenegi {
  etiket: string;
  aciklama: string;
}

/** Ortak kararda bir ajanın oyu. */
export interface Oy {
  ajan: string;         // kart id
  ajan_ad: string;
  kisa: string;         // kısaltma (PO, TKM...)
  secim: string[];      // seçtiği seçeneklerin etiketleri; insana bıraktıysa boş
  insana: boolean;      // "bu karar projenin sahibinin"
  gerekce: string;
  soran?: boolean;      // soruyu soran ajan (oyu kendi önerisidir)
}

/** Ajanın sorduğu çoktan seçmeli soru. Önce ekip oylar; anlaşamazsa insana gelir. */
/** is_kurali: doküman-kod çelişkisi, hesap, tarih, kapsam, hata davranışı, mevzuat yorumu; teknik: uygulama ve teknoloji tercihi. */
export type SoruKonusu = "is_kurali" | "teknik";

export interface AjanSorusu {
  baslik: string;
  soru: string;
  coklu: boolean;
  secenekler: SoruSecenegi[];
  soran: string;        // ajan kart id
  soran_ad: string;
  insan?: boolean;      // soran ajana göre bu kararı yalnızca projenin sahibi verebilir
  konu?: SoruKonusu;    // is_kurali_sana aşamalarında yönlendirme için
  oylar?: Oy[];         // ekip oyladıysa: kim neyi seçti
  neden?: string;       // neden sana geldi
  oneri_id?: string;    // gelişim önerisi (kaynak: gelisim)
  /** Aşama sonu kapısındaki madde (kaynak: kapi): karar özeti maddesi, mimari karar (seçenekleriyle) ya da belgenin geneli. */
  kapi?: { tur: "ozet" | "adr" | "genel"; madde_turu?: "karar" | "varsayim" | "kapsam"; oneri?: string };
}

export interface Bekleme {
  sebep: BeklemeSebebi;
  asama_id: string | null;
  asama_ad: string | null;
  mesaj: string;
  baslik?: string;            // tur sınırında: "Testler geçmedi", "Sistem denetimi geçmedi", "Onay kurulu ikna olmadı"...
  secenekler: Secenek[];
  sorular?: AjanSorusu[];
  kaynak?: BeklemeKaynagi;
  bekleyen_geri_bildirim?: string | null;   // onaycı sorusunda: cevaptan sonra üreticiye gidecek bulgular
  ekip_kararlari?: Karar[];                 // aynı soru turunda ekibin kendisinin karar verdiği sorular
  detay: string | null;
  adim_id: number;
  zaman: string;
  geri_hedefler?: { id: string; ad: string }[];
  cikarilabilir?: string[];   // tur sınırında: bu fikirde devreden çıkarılabilecek onaycılar (yalnızca atlanabilir olanlar, ör. mevzuat)
  varsayilan_hedef?: string | null;
  birader?: BiraderDegerlendirmesi | null;   // kapıda: Büyük Birader'in bu aşama için değerlendirmesi
}

export interface KaynakBilgisi {
  yollar: string[];      // senin makinendeki asıl yollar
  dosya_sayisi: number;
  satir: number;
  boyut: number;
  donusturulen: number;  // HTML'e çevrilen Word belgeleri
  atlanan: number;
}

export interface ProjeBilgisi {
  yol: string;             // senin makinendeki asıl klasör; Kovan ona dokunmaz
  dosya_sayisi: number;
  satir: number;
  boyut: number;
  utf8_olmayan: number;
  atlanan: number;
  test_komutu: string | null;   // saptanan öneri
  bos?: boolean;                // boş projeyle başlandı (yalın akış): klasör verilmedi, iş sıfırdan yazılır
}

/** İş bitince çıkan yama: cikti/degisiklik.patch ve yamaya girmeyen dosyalar. */
export interface YamaOzeti {
  dosya: string;           // fikir klasörüne göre
  dosyalar: { yol: string; durum: "eklendi" | "silindi" | "degisti"; ayri: boolean }[];
}

/** Yamadaki bir satır. "not" yamanın kendi notudur (dosya sonunda satır sonu yok). Satır numarası o tarafta yoksa null. */
export interface FarkSatiri {
  tur: "ekle" | "sil" | "ayni" | "not";
  eski: number | null;     // dokunulmamış dosyadaki satır numarası
  yeni: number | null;     // değişmiş dosyadaki satır numarası
  metin: string;
}

/** Yamanın bir parçası: değişen satırlar ve çevrelerindeki değişmeyen birkaç satır. */
export interface FarkParcasi {
  eski_bas: number;
  yeni_bas: number;
  satirlar: FarkSatiri[];
}

export interface FarkDosyasi {
  yol: string;             // proje köküne göre
  durum: "eklendi" | "silindi" | "degisti";
  ayri: boolean;           // ikili ya da UTF-8 değil: satır satır gösterilemez
  eklenen: number;         // yamadaki sayı; gösterim kısaltılsa da tamdır
  silinen: number;
  parcalar: FarkParcasi[];
  kesildi: boolean;        // gösterim sınırı aşıldı: kalan satırlar yama dosyasında
}

/** Yamanın ekranda satır satır gösterilen hali (GET /api/fikirler/:fid/fark). Kaynak yamanın kendisidir. */
export interface Fark {
  dosya: string;           // fikir klasörüne göre yama dosyası
  dosyalar: FarkDosyasi[];
  eklenen: number;
  silinen: number;
  kesildi: boolean;
}

// ------------------------------- proje haritası -------------------------------

/** Uzun dosyanın bir bölümünün notu (satır aralığıyla). */
export interface HaritaBolumu {
  bas: number;
  son: number;
  ne: string;
}

/** Haritada bir dosyanın notu. Notu model yazar; yol gösterir, kanıt değildir. */
export interface HaritaDosyasi {
  yol: string;             // proje köküne göre
  ozet: string;            // dosya içeriğinin özeti: dosya değişince not eskir ve yeniden okunur
  satir: number;
  ne: string;              // dosya ne işe yarar (bir iki cümle)
  sunar: string[];         // dışarıya sunduğu başlıca adlar
  kullanir: string[];      // dayandığı öteki dosyalar ya da modüller
  bolumler?: HaritaBolumu[];   // uzun dosyada bölüm bölüm notlar
  kismen?: boolean;        // dosyanın tamamı okunmadı (çok uzun ya da veri dosyası)
}

/** Projenin haritası (calisma/.bellek/<anahtar>/harita.json). Verilen klasöre yazılmaz. */
export interface ProjeHaritasi {
  surum: 1;
  proje: string;           // asıl klasör
  zaman: string;           // son güncelleme
  motor: string | null;    // notları en son yazan motor ve model
  model: string | null;
  genel: string;           // projenin genel bakışı (model yazdı)
  genel_ozet: string;      // genel bakışın dayandığı notların özeti; notlar değişince genel bakış yenilenir
  dosyalar: HaritaDosyasi[];
  atlanan: { yol: string; neden: string }[];   // okunmayanlar (ikili, sır, üretilmiş dosya)
  hatalar: { yol: string; neden: string }[];   // son koşuda notu çıkarılamayanlar; sonraki koşu yeniden dener
}

/** Süren ya da son biten harita koşusu (yalnızca bellekte; sunucu yeniden başlarsa kaybolur, notlar kalır). */
export interface HaritaKosusu {
  durum: "calisiyor" | "durduruluyor" | "bitti" | "durduruldu" | "hata";
  mod: Mod;
  motor: string;
  model: string;
  basla: string;
  bitis: string | null;
  toplam_cagri: number;    // tahmin; koşu ilerledikçe düzelir
  biten_cagri: number;
  toplam_dosya: number;    // bu koşuda okunacak dosya
  biten_dosya: number;
  hatali_dosya: number;
  son: string | null;      // en son okunan dosya
  mesaj: string | null;
  maliyet_usd: number;
  girdi_token: number;
  cikti_token: number;
}

/** Haritanın bir proje klasörü için durumu (POST /api/harita/durum). */
export interface HaritaDurumu {
  proje: string;
  var: boolean;            // en az bir dosyanın notu var
  zaman: string | null;
  dosya_sayisi: number;    // şu an klasördeki okunabilir dosyalar
  satir: number;
  notlu: number;           // notu güncel olan dosya
  bekleyen: number;        // yeni ya da değişmiş; notu yok ya da eski
  atlanan: number;
  cagri_tahmini: number;   // bekleyenler için yaklaşık model çağrısı
  genel_var: boolean;
  yazar: { motor: string; model: string; yerel: boolean } | null;   // seçili modda haritayı hangi motor yazar
  kosu: HaritaKosusu | null;
}

/** Bir işin istemlerine giren harita: işin ilk isteminde sabitlenir, yalnızca kopyadaki haliyle güncel notları taşır. */
export interface IsHaritasi {
  zaman: string | null;
  toplam: number;          // haritadaki not sayısı (eskiyenler dahil)
  genel: string;
  dosyalar: HaritaDosyasi[];
}

/** Onaycının KÜÇÜK bulgusu: aşamayı durdurmaz; aynı aşamanın sonraki turuna ve bu belgeyi girdi alan aşamalara not olarak gider. */
export interface OnayNotu {
  asama_id: string;
  asama_ad: string;
  cikti: string | null;     // notun ilgili olduğu belge
  inceleyen: string;        // kart id
  inceleyen_ad: string;
  metin: string;
  tur: number;
}

export interface Fikir {
  id: string;
  baslik: string;
  metin: string;
  profil: string;
  motor: Mod;
  durum: FikirDurumu;
  asama_idx: number;
  tur: number;
  faz: "uret" | "dogrula";
  ek_tur: number;
  soru_turu: number;
  onaylayanlar?: string[];   // bu aşama döngüsünde ONAY veren onaycılar (kart id); revizyon turunda yeniden bakmaz
  geri_bildirim: string | null;
  bekleme: Bekleme | null;
  butce_usd: number;
  maliyet_usd: number;
  girdi_token: number;
  cikti_token: number;
  istisnalar: Record<string, string>;
  surum?: number;                 // 1, 2, ...: gelişim önerileriyle başlatılan her yeni sürüm bir artar
  temel_fikir?: string | null;    // önceki sürümün fikir id'si
  sonraki_surum?: string | null;  // bu fikirden başlatılan yeni sürüm
  kapsam_disi?: string[];         // "bu fikirde alanıma giren konu yok" diyen onaycılar (ör. mevzuat)
  cikarilanlar?: string[];        // kapsam_disi içinden: projenin sahibinin tur sınırında devreden çıkardıkları
  notlar?: OnayNotu[];            // onay kurulunun küçük (engellemeyen) bulguları
  kaynak?: KaynakBilgisi | null;   // replatform: mevcut sistemin kodu ve dokümanları (kod/kaynak/); mevcut projede: ekler
  proje?: ProjeBilgisi | null;     // mevcut proje üzerinde iş: projenin çalışma kopyası (kod/proje/)
  katilim?: Katilim;               // aşama sonu kapısı: eski kayıtlarda yok (sonda)
  birader_veto?: number;           // bu aşama döngüsünde Büyük Birader'in veto sayısı
  hedef_yigin?: string | null;     // yeni kodun teknolojisi (karar defterine de yazılır)
  olusturma: string;
  guncelleme: string;
  baslama: string | null;
  bitis: string | null;
}

export type AdimTipi = "uret" | "inceleme" | "kontrol" | "sistem" | "oy" | "sohbet";

export interface Adim {
  id: number;
  fikir_id: string;
  asama_id: string;
  asama_ad: string;
  tip: AdimTipi;
  ajan: string;
  ajan_ad: string;
  tur: number;
  deneme: number;
  durum: string;
  basla: string;
  bitis: string | null;
  sure_sn: number | null;
  maliyet_usd: number;
  girdi_token: number;
  cikti_token: number;
  ajan_turu: number;
  ozet: string;
  dosya: string;
  motor: string | null;
  model: string | null;
}

/** Karar defterindeki bir kayıt: ajanın sorusu ve kararı ekibin mi senin mi verdiği. */
export interface Karar {
  zaman: string;
  asama_id: string | null;
  asama_ad: string | null;
  soran: string;
  baslik: string;
  soru: string;
  cevap: string;
  karar_veren?: "insan" | "ekip";   // eski kayıtlarda yok: insan
  kural?: "oybirligi" | "cogunluk";
  oylar?: Oy[];
}

/** Teslim planındaki bir iş kalemi (Proje Yöneticisi'nin kovan-plan bloğundan). */
export interface PlanKalemi {
  id: string;            // P1, P2...
  baslik: string;
  gelistirici: string;   // kart id: be-yazilimci, fe-yazilimci
  bagimli: string[];
  kabul: string[];       // karşıladığı kabul kriterleri (K1...)
  kapsam: string;
}

export interface PlanKalemiGorunumu extends PlanKalemi {
  gelistirici_ad: string;
  gelistirici_kisa: string;
  durum: "tamam" | "aktif" | "bekliyor" | "sirada";
  asamalar: string[];    // bu kalemin aşama id'leri
}

/** Ürün Sahibi'nin teslimden sonra getirdiği gelişim önerisi. */
export interface GelisimOnerisi {
  id: string;            // G1, G2...
  baslik: string;
  aciklama: string;
  deger: string;         // kullanıcıya ne kazandırır
  efor: string;          // S, M, L
  oncelik: string;       // yuksek, orta, dusuk
}

/** Mimari karar kaydı (ADR): Mimar teknik planda ```kovan-adr bloğuyla yazar; onaydan sonra kod/adr/ altına dosya olarak çıkar. */
export interface AdrSecenegi {
  ad: string;
  arti: string;
  eksi: string;
}

export interface Adr {
  id: string;            // ADR-1, ADR-2...
  baslik: string;
  alan: string;          // calisma_bicimi, veri, performans, hata, guvenlik, entegrasyon, test, diger
  baglam: string;
  secenekler: AdrSecenegi[];
  karar: string;         // seçilen seçeneğin adı
  gerekce: string;
  sonuclar: string;
  kurallar: string[];    // ilgili kurallar ve kalemler (E3, P2...)
}

export type GelisimKarari = "al" | "degistir" | "simdilik_hayir" | "asla";

/** Gelişim defteri: önerilere senin kararların. Sonraki sürümlerde PO bunlara bakar. */
export interface GelisimKaydi extends GelisimOnerisi {
  karar: GelisimKarari;
  not: string;
  zaman: string;
  surum: number;
  fikir_id: string;
}

export interface Cevap {
  secilenler: string[];
  serbest?: string;
}

// ------------------------------------ API yanıtları ------------------------------------

export interface FikirOzeti {
  id: string;
  baslik: string;
  durum: FikirDurumu;
  profil: string;
  akis_ad: string;
  motor: Mod;
  maliyet_usd: number;
  butce_usd: number;
  olusturma: string;
  guncelleme: string;
  asama_ad: string;
  asama_no: number;
  asama_sayisi: number;
  bekleme_sebebi: BeklemeSebebi | null;
  bekleme_basligi?: string | null;   // tur sınırında engelin türü ("Testler geçmedi"...)
  birader: BiraderHukmu | null;   // Büyük Birader'in son hükmü (listede işaret için)
}

export interface OnayRozeti {
  ad: string;
  kisa: string;
  durum: string | null;
}

export type AsamaDurumu = "tamam" | "atlandi" | "bekliyor" | "aktif" | "sirada" | "durdu" | "bekleyen";

export interface AsamaGorunumu {
  id: string;
  ad: string;
  tur: AsamaTuru;
  kalem: string | null;          // iş kalemi aşamasıysa kalem kimliği (P1)
  kalem_baslik: string | null;
  durum: AsamaDurumu;
  ajan: string;        // kısaltma
  ajan_ad: string;
  motor: string | null;
  yazabilir: string[];
  kilitle: string[];
  en_fazla_tur: number;
  onaylar: OnayRozeti[];
}

export interface DosyaBilgisi {
  yol: string;
  boyut: number;
}

export interface FikirDetayi {
  fikir: Fikir;
  klasor: string;        // fikrin bu makinedeki klasörü: belgeler/, kod/ (ürün), incelemeler/
  akis_ad: string;
  yalin: boolean;        // yalın akış (proje ile çalış): iki kapı var, onay kapısı seçimi ve boyut gösterilmez
  asamalar: AsamaGorunumu[];
  adimlar: Adim[];
  bekleme: Bekleme | null;
  kararlar: Karar[];
  plan: PlanKalemiGorunumu[] | null;
  gelisim: GelisimKaydi[];
  adrler: Adr[];
  birader_acik: boolean;                // bu fikirde Büyük Birader çalışıyor mu
  birader: BiraderDegerlendirmesi[];    // Büyük Birader'in aşama aşama değerlendirmeleri (eskiden yeniye)
  onaylar: OnayKaydi[];                 // kapıda verdiğin onaylar
  sohbet: SohbetMesaji[];               // ajanlarla ve Büyük Birader'le konuşmalar
  sohbet_hedefleri: { id: string; ad: string; kisa: string; asama_id: string | null; asama_ad: string | null }[];   // şu an kime sorabilirsin
  is: IsKaydi | null;                   // mevcut projede: onaylanmış öneri kartı
  yama: YamaOzeti | null;               // mevcut projede: üretilmiş yama
  fark_acik: boolean;                   // yama güncel mi (teslim kapısında ya da iş bitmiş): Değişiklikler paneli gösterilir
  harita: { dosya: number; toplam: number; zaman: string | null } | null;   // bu işin istemlerine giren proje haritası (kaç dosyanın notu); yoksa null
  sonraki_surum_metni: string | null;   // kabul edilen gelişim önerileri varsa yeni sürümün tohum metni
  dosyalar: { belgeler: DosyaBilgisi[]; incelemeler: DosyaBilgisi[]; kod: DosyaBilgisi[]; kaynak: DosyaBilgisi[]; proje: DosyaBilgisi[]; cikti: DosyaBilgisi[] };
  onizlemeler: { ad: string; yol: string }[];
  denemeler: DenemeKaydi[];             // yalın akış: teslimde yaptığın denemeler
  dene_acik: boolean;                   // kabul kapısında deneme yapılabilir mi
  retro: Retro | null;                  // yalın akış: teslim kapısında ve sonrasında işin retrosu
  ders_acik: boolean;                   // ders kabul edilebilir mi (proje klasörüyle başlayan iş, teslim kapısında ya da tamamlanmış)
  proje_dersleri: ProjeDersi[];         // bu projenin belleğindeki onaylı dersler (bütün işlerden)
  aktif_sure_sn: number;
  ajan_cagrisi: number;
  motor_cagrilari: Record<string, number>;
}

export interface DosyaIcerigi {
  yol: string;
  icerik: string;
  kesildi: boolean;
  boyut: number;
}

export interface MotorDurumu {
  hazir: boolean;
  surum: string;
  hata: string | null;
  yol: string | null;
  tur: string;
  yerel: boolean;
  model: string | null;
  adres?: string;
  ollama_surum?: string | null;
  /** OpenAI uyumlu motor: anahtar nereden geliyor. Anahtarın kendisi hiçbir yanıtta yok. */
  anahtar_kaynagi?: AnahtarKaynagi | null;
  anahtar_basligi?: string;
  /** İşletim sisteminin kasası (ör. "macOS Anahtar Zinciri"); yoksa null. */
  kasa?: string | null;
}

/** Ayarlar ekranındaki kaydet, dene ve sil işlemlerinin yanıtı. */
export interface BaglantiSonucu extends MotorDurumu {
  modeller: string[];
}

/** ekran: Ayarlar ekranından girildi (bellekte); kasa: işletim sisteminin kasası; dosya: anahtar_dosyasi; degisken: anahtar_degiskeni. */
export type AnahtarKaynagi = "ekran" | "kasa" | "dosya" | "degisken";

export interface HedefYigin {
  id: string;
  ad: string;
  aciklama: string;   // ajanlara bağlayıcı karar olarak giden metin
}

export interface DurumYaniti {
  surum: string;
  varsayilan_motor: Mod;
  calisma: string;
  paralel_fikir: number;
  paralel_inceleme: boolean;
  claude_inceleme_modeli: string | null;
  ajan_sorulari: boolean;
  en_fazla_soru_turu: number;
  ortak_karar: { acik: boolean; kurul: { id: string; ad: string; kisa: string }[]; kural: "oybirligi" | "cogunluk" };
  hedef_yiginlar: HedefYigin[];
  ornek_kaynak: string | null;  // Kovan'la gelen kurgusal eski sistem (ornekler/reeskont-eski), replatform örneği için
  ornek_proje: string | null;   // Kovan'la gelen kurgusal küçük proje (ornekler/proje-ornek), mevcut proje örneği için
  katilim: Katilim;             // yeni fikirde varsayılan katılım (aşama sonu kapıları)
  buyuk_birader: boolean;       // Büyük Birader açık mı
  yerel_motor: string | null;
  modlar: Mod[];                // bu kurulumda açık modlar
  dis_ayar: string | null;      // okunan dış ayar dosyası   // "Hepsi yerel" modunda bütün ajanların kullandığı motor
  motorlar: Record<string, MotorDurumu>;
}

export interface AjanOzeti {
  id: string;
  ad: string;
  kisaltma: string;
  motor: string;
  model: string;
  yerel_model: string | null;
  aciklama: string;
  araclar: string[];
  izinli_komutlar: string[];
  sure_dk: number;
  butce_usd: number | null;
  sistem_promptu: "degistir" | "ekle";
  sinirlar: string;
  govde: string;
  dosya: string;
  motor_modeli: string;
  motor_yerel: boolean;
  secim: { motor: string; model: string } | null;   // Ajanlar ekranından seçilen motor ve model
  uretir: string[];
  onaylar: string[];
}

export interface AkisAsamaOzeti {
  id: string;
  ad: string;
  tur: AsamaTuru;
  ajan: string | null;
  ajan_ad: string | null;
  ajan_kisa: string | null;
  girdiler: string[];
  cikti: string | null;
  salt_okunur: boolean;
  kilitle: string[];
  yazabilir: string[];
  en_fazla_tur: number;
  is_kurali_sana: boolean;
  once_soru: boolean;
  kosul: Kosul | null;                // mevcut projede: yalnızca bu boyut ve taraflarda koşar
  kapi: boolean;                      // "planlama" katılımında bu aşamanın sonunda onay kapısı açılır
  dogrulama: { ad: string; tip: "komut" | "ajan" | "plan" | "atif" | "adr"; komut: string | null; inceleyen: string | null; inceleyen_ad: string | null; atlanabilir: boolean; taraf: string | null; adr_zorunlu: string[]; beklenen: "yesil" | "kirmizi" }[];
  kalem_adimlari: AkisAsamaOzeti[];   // tur: kalemler ise her kalem için tekrarlanan adımlar
}

export interface AkisOzeti {
  id: string;
  ad: string;
  aciklama: string;
  fikir_butcesi_usd: number;
  ortak_karar: boolean;
  kaynak: "zorunlu" | "yok" | "proje";   // zorunlu: mevcut sistemin kaynaklarıyla başlar (replatform); proje: mevcut proje üzerinde iş
  buyuk_birader: boolean;                // bu akışta Büyük Birader çalışır mı (ayarda da açık olmalı)
  yalin: boolean;                        // yalın akış: onay kurulu ve ara kapı yok; boş projeyle de başlar
  asamalar: AkisAsamaOzeti[];
}
