// Proje haritası: seçilen klasördeki dosyaları model bir kez okur, her dosya için kısa bir not yazar; Kovan notları proje
// belleğinde saklar ve bu projedeki işlerin istemine koyar. Sonraki koşuda yalnızca yeni ve değişen dosyalar okunur.
// Klasöre yazılmaz; sır taşıyabilecek dosyalar okunmaz. Koşu arka plandadır: sayfa kapansa da sürer, durdurulabilir.
import { useState } from "react";
import { api, type HaritaDurumu, type HaritaKosusu, type Mod, type ProjeHaritasi } from "../api";
import { zaman } from "../bicim";
import { useYokla } from "../kullan";
import { Simge } from "./Simge";

const sayi = (n: number) => n.toLocaleString("tr-TR");
const suruyor = (k: HaritaKosusu | null | undefined) => k?.durum === "calisiyor" || k?.durum === "durduruluyor";

/** Notları kimin yazacağı ve dosya içeriğinin nereye gideceği. */
function yazarCumlesi(y: NonNullable<HaritaDurumu["yazar"]>): string {
  if (y.motor === "deneme") return "Deneme motoru: gerçek model çağrılmaz, notlar örnek amaçlıdır.";
  if (y.yerel) return `Notları yerel motor yazar (${y.motor}, ${y.model}); dosyaların içeriği Claude'a gitmez.`;
  return `Notları ${y.motor === "claude" ? "Claude" : y.motor} yazar (${y.model}); dosyaların içeriği ona gider.`;
}

export function HaritaPaneli({ klasor, mod }: { klasor: string; mod: Mod }) {
  const [aralik, setAralik] = useState<number | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [acik, setAcik] = useState(false);
  const { veri, hata: durumHatasi, yenile } = useYokla(async () => {
    const d = await api.haritaDurumu(klasor, mod);
    setAralik(suruyor(d.kosu) ? 1200 : null);   // yalnızca koşu sürerken yokla
    return d;
  }, aralik, `harita:${klasor}:${mod}`);
  // Kayıtlı notlar: yalnızca "Haritayı gör" açıkken, harita her yenilendiğinde yeniden
  const { veri: kayit } = useYokla(() => (acik ? api.haritaOku(klasor) : Promise.resolve(null)), null, `harita-oku:${klasor}:${acik}:${veri?.zaman ?? ""}:${veri?.notlu ?? 0}`);

  const yap = async (is: () => Promise<unknown>) => {
    setMesgul(true);
    setHata(null);
    try { await is(); setAralik(1200); await yenile(); } catch (e) { setHata((e as Error).message); } finally { setMesgul(false); }
  };

  if (durumHatasi && !veri) return <p className="alan-not harita-hata"><Simge ad="uyari" boyut={14} /> Proje haritası: {durumHatasi}</p>;
  if (!veri) return <p className="alan-not">Proje taranıyor...</p>;

  const k = veri.kosu;
  const calisiyor = suruyor(k);
  const eksik = veri.bekleyen > 0 || veri.cagri_tahmini > 0;
  const disari = veri.yazar && !veri.yazar.yerel && veri.yazar.motor !== "deneme";
  const baslat = () => {
    if (disari && !window.confirm(`${sayi(veri.bekleyen)} dosyanın içeriği ${veri.yazar!.motor === "claude" ? "Claude'a" : veri.yazar!.motor + " motoruna"} gönderilecek ` +
      `(yaklaşık ${sayi(veri.cagri_tahmini)} model çağrısı).\n\nKurum içi bir projeyse önce kurumunun politikasına bak. Devam edilsin mi?`)) return;
    void yap(() => api.haritaBaslat(klasor, mod));
  };

  return (
    <section className="harita" aria-labelledby="harita-baslik">
      <h3 id="harita-baslik" className="dene-baslik">Proje haritası</h3>

      {calisiyor && k ? (
        <>
          <p className="dene-durum">
            {k.durum === "durduruluyor" ? "Durduruluyor; süren çağrı bitince durur." : "Dosyalar okunuyor."}{" "}
            {sayi(k.biten_dosya)} / {sayi(k.toplam_dosya)} dosya, {sayi(k.biten_cagri)} / {sayi(Math.max(k.toplam_cagri, k.biten_cagri))} çağrı
            {k.hatali_dosya > 0 ? `, ${sayi(k.hatali_dosya)} dosyanın notu çıkmadı` : ""}
          </p>
          {/* İlerleme çağrıya göre: uzun bir dosya onlarca çağrı sürer, dosya sayısı o sırada yerinde sayar */}
          <div className="harita-cizgi" role="progressbar" aria-label="Harita ilerlemesi" aria-valuemin={0} aria-valuemax={Math.max(k.toplam_cagri, k.biten_cagri)} aria-valuenow={k.biten_cagri}>
            <span style={{ width: `${k.toplam_cagri ? Math.min(100, (k.biten_cagri / Math.max(k.toplam_cagri, k.biten_cagri)) * 100) : 0}%` }} />
          </div>
          {k.son && <p className="harita-son">son: <code>{k.son}</code></p>}
          <p className="alan-not">Yazan: {k.motor} ({k.model}). Sayfayı kapatsan da sürer; çıkan notlar her çağrıdan sonra saklanır.</p>
        </>
      ) : (
        <>
          <p className="alan-not">
            {!veri.var
              ? <>Bu projenin haritası yok. Kovan {sayi(veri.dosya_sayisi)} dosyayı ({sayi(veri.satir)} satır) modele bir kez okutur ve her dosya için kısa bir not çıkarır;
                bu projedeki işlerde ajanlar projeyi bu notlarla tanır. Yaklaşık {sayi(veri.cagri_tahmini)} model çağrısı.</>
              : eksik
                ? <>{sayi(veri.notlu)} dosyanın notu güncel. {veri.bekleyen > 0
                    ? <>{sayi(veri.bekleyen)} dosyanın notu yok ya da dosya sonradan değişmiş; yalnızca onlar okunur (yaklaşık {sayi(veri.cagri_tahmini)} model çağrısı).</>
                    : <>Genel bakış eksik ya da eskimiş (yaklaşık {sayi(veri.cagri_tahmini)} model çağrısı).</>}</>
                : <>Harita güncel: {sayi(veri.notlu)} dosyanın notu var ({sayi(veri.satir)} satır){veri.zaman ? `, ${zaman(veri.zaman)}` : ""}. Bu projede başlattığın işin istemine girer.</>}
            {veri.atlanan > 0 && <> {sayi(veri.atlanan)} öğe okunmaz: bağımlılık ve derleme klasörleri, sır taşıyabilecek dosyalar, ikili ve makinenin ürettiği dosyalar.</>}
          </p>
          {veri.var && eksik && <p className="alan-not">Güncellemeden başlatırsan işe yalnızca güncel notlar girer.</p>}
          {eksik && veri.yazar && <p className="alan-not">{yazarCumlesi(veri.yazar)}</p>}
          {k?.mesaj && (
            <p className={`dene-durum harita-sonuc harita-sonuc--${k.durum}`} role="status">
              Son koşu: {k.mesaj}
            </p>
          )}
        </>
      )}

      {hata && <p className="hata-satiri" role="alert"><Simge ad="uyari" /> {hata}</p>}
      <div className="dene-dugmeler">
        {calisiyor ? (
          <button type="button" className="dugme dugme--ikincil dugme--kucuk" disabled={mesgul || k?.durum === "durduruluyor"} onClick={() => void yap(() => api.haritaDurdur(klasor))}>
            <Simge ad="dur" boyut={14} /> Durdur
          </button>
        ) : eksik && veri.dosya_sayisi > 0 && (
          <button type="button" className="dugme dugme--ikincil dugme--kucuk" disabled={mesgul} onClick={baslat}>
            <Simge ad="oynat" boyut={14} /> {!veri.var ? "Haritayı çıkar" : veri.bekleyen > 0 ? "Haritayı güncelle" : "Haritayı tamamla"}
          </button>
        )}
        {veri.notlu > 0 && (
          <button type="button" className="dugme dugme--ikincil dugme--kucuk" aria-expanded={acik} onClick={() => setAcik((a) => !a)}>
            <Simge ad="goz" boyut={14} /> {acik ? "Haritayı gizle" : "Haritayı gör"}
          </button>
        )}
      </div>

      {acik && (kayit?.harita ? <HaritaNotlari harita={kayit.harita} /> : <p className="bos-not">Yükleniyor...</p>)}
    </section>
  );
}

/** Kayıtlı harita: genel bakış ve dosya notları. Notları model yazdı; yanılmış olabilir. */
function HaritaNotlari({ harita }: { harita: ProjeHaritasi }) {
  return (
    <div className="harita-notlar">
      <p className="alan-not">Notları {harita.motor} ({harita.model}) yazdı, {zaman(harita.zaman)}. Bir model yazdı; yanılmış olabilir. Ajanlar dosyayı değiştirmeden önce yine açıp okur.</p>
      {harita.genel && <p className="harita-genel">{harita.genel}</p>}
      <ul className="harita-liste">
        {harita.dosyalar.map((d) => (
          <li key={d.yol}>
            <span className="harita-yol">{d.yol}</span> <span className="harita-satir">{sayi(d.satir)} satır{d.kismen ? ", kısmen okundu" : ""}</span>
            <span className="harita-ne">{d.ne}</span>
            {(d.sunar.length > 0 || d.kullanir.length > 0) && (
              <span className="harita-ek">
                {d.sunar.length > 0 && <>Sunar: {d.sunar.join(", ")}. </>}
                {d.kullanir.length > 0 && <>Kullanır: {d.kullanir.join(", ")}.</>}
              </span>
            )}
          </li>
        ))}
      </ul>
      {harita.hatalar.length > 0 && (
        <p className="alan-not">Notu çıkarılamayan dosyalar (sonraki koşuda yeniden denenir): {harita.hatalar.map((h) => h.yol).join(", ")}</p>
      )}
    </div>
  );
}
