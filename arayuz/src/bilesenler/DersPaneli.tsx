// Retro ve dersler: işin retrosundan çıkan ders adayları. Yalnızca kabul ettiğin ders proje belleğine girer ve aynı
// projedeki sonraki işlerin istemine konur; kararı ajan veremez. Retroyu Kovan kayıtlardan derler, model yazmaz.
import { useState } from "react";
import { api, type DersAdayi, type FikirDetayi } from "../api";
import { Simge } from "./Simge";

const DERS_SINIRI = 300;

export function DersPaneli({ fikirId, detay, onBitti }: { fikirId: string; detay: FikirDetayi; onBitti: () => void }) {
  const [metinler, setMetinler] = useState<Record<string, string>>({});
  const [yeni, setYeni] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const retro = detay.retro;
  if (!retro) return null;

  const yap = async (is: () => Promise<unknown>) => {
    setMesgul(true);
    setHata(null);
    try { await is(); onBitti(); } catch (e) { setHata((e as Error).message); } finally { setMesgul(false); }
  };
  const metni = (a: DersAdayi) => metinler[a.id] ?? a.metin;
  const kabul = (a: DersAdayi) => yap(() => api.dersKarari(fikirId, a.id, "kabul", metni(a)));
  const at = (a: DersAdayi) => yap(() => api.dersKarari(fikirId, a.id, "at"));
  const s = retro.sayilar;

  return (
    <section className="dene" aria-labelledby="ders-baslik">
      <h3 id="ders-baslik" className="dene-baslik">Bu işten çıkan dersler</h3>
      <p className="alan-not">
        Bu listeyi Kovan kayıtlardan derledi: yazdığın notlar ders adayı oldu. Kabul ettiğin ders bu projedeki sonraki işlerin
        istemine girer; karar vermediğin aday hiçbir yere yazılmaz.
      </p>
      <p className="dene-durum">
        {s.kirmizi_tur} kırmızı tur · {s.not} not · {s.ajan_cagrisi} ajan çağrısı
        {retro.yuklenen_dersler.length > 0 ? ` · bu işe ${retro.yuklenen_dersler.length} ders yüklendi` : ""}
      </p>
      {retro.takilmalar.length > 0 && (
        <ul className="ders-takilma">
          {retro.takilmalar.map((t, i) => <li key={i}>{t.asama_ad}, {t.tur}. tur: {t.ne}</li>)}
        </ul>
      )}

      {retro.adaylar.length > 0 ? (
        <ul className="ders-liste">
          {retro.adaylar.map((a) => (
            <li key={a.id} className="ders-oge">
              {a.karar === "bekliyor" ? (
                <label className="alan">
                  <span className="alan-ad">{a.id}<span className="alan-ipucu"> tek cümlelik bir kurala çevir</span></span>
                  <input type="text" value={metni(a)} maxLength={DERS_SINIRI} disabled={mesgul}
                    onChange={(e) => setMetinler({ ...metinler, [a.id]: e.target.value })} />
                </label>
              ) : (
                <p className="ders-metin"><span className="alan-ad">{a.id}</span> {a.metin}</p>
              )}
              <p className="ders-kanit">Kanıt: {a.kanit}</p>
              <div className="dene-dugmeler">
                {a.karar === "bekliyor" && (
                  <>
                    <button type="button" className="dugme dugme--ikincil dugme--kucuk" disabled={mesgul || !metni(a).trim()} onClick={() => kabul(a)}>Kabul et</button>
                    <button type="button" className="dugme dugme--ikincil dugme--kucuk" disabled={mesgul} onClick={() => at(a)}>At</button>
                  </>
                )}
                {a.karar === "kabul" && (
                  <>
                    <span className="ders-durum ders-durum--kabul">Kabul edildi</span>
                    <button type="button" className="dugme dugme--ikincil dugme--kucuk" disabled={mesgul} onClick={() => at(a)}>Geri al</button>
                  </>
                )}
                {a.karar === "atildi" && (
                  <>
                    <span className="ders-durum">Atıldı</span>
                    <button type="button" className="dugme dugme--ikincil dugme--kucuk" disabled={mesgul} onClick={() => kabul(a)}>Kabul et</button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="alan-ipucu">Bu işte not yazmadın; ders adayı çıkmadı. İstersen aşağıya kendi dersini yaz.</p>
      )}

      <div className="ders-yeni">
        <label className="alan">
          <span className="alan-ad">Kendi dersin<span className="alan-ipucu"> tek cümle; bu projedeki sonraki işlerde uyulacak kural</span></span>
          <input type="text" value={yeni} maxLength={DERS_SINIRI} disabled={mesgul} placeholder="Bu projede tarihler yyyyMMdd biçiminde tutulur"
            onChange={(e) => setYeni(e.target.value)} />
        </label>
        <div className="dene-dugmeler">
          <button type="button" className="dugme dugme--ikincil dugme--kucuk" disabled={mesgul || !yeni.trim()}
            onClick={() => yap(async () => { await api.dersYaz(fikirId, yeni); setYeni(""); })}>
            Dersi ekle
          </button>
        </div>
      </div>

      {hata && <p className="hata-satiri" role="alert"><Simge ad="uyari" /> {hata}</p>}

      {detay.proje_dersleri.length > 0 && (
        <details className="ders-bellek">
          <summary>Bu projenin dersleri ({detay.proje_dersleri.length})</summary>
          <ul className="ders-liste">
            {detay.proje_dersleri.map((d) => (
              <li key={d.id} className="ders-oge">
                <p className="ders-metin"><span className="alan-ad">{d.id}</span> {d.metin}</p>
                <div className="dene-dugmeler">
                  <button type="button" className="dugme dugme--ikincil dugme--kucuk" disabled={mesgul} onClick={() => yap(() => api.projeDersiSil(fikirId, d.id))}>Sil</button>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
