// Teslimde dene: onaylı deneme komutu yamalı projenin geçici bir kopyasında koşar; yazdığın girdi stdin'den gider.
// Komut senin onayından gelir (iş kartı ya da burada yazdığın); istek yalnızca girdiyi taşır.
import { useState } from "react";
import { api, type DenemeKaydi, type FikirDetayi } from "../api";
import { Simge } from "./Simge";

export function DenePaneli({ fikirId, detay, onBitti }: { fikirId: string; detay: FikirDetayi; onBitti: () => void }) {
  const [kayitli, setKayitli] = useState(detay.is?.deneme_komutu ?? "");
  const [duzenle, setDuzenle] = useState(!kayitli);
  const [yeniKomut, setYeniKomut] = useState(kayitli);
  const [girdi, setGirdi] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [sonuc, setSonuc] = useState<DenemeKaydi | null>(detay.denemeler.at(-1) ?? null);
  const [hata, setHata] = useState<string | null>(null);

  const yap = async (is: () => Promise<void>) => {
    setMesgul(true);
    setHata(null);
    try { await is(); onBitti(); } catch (e) { setHata((e as Error).message); } finally { setMesgul(false); }
  };
  const kaydet = () => yap(async () => {
    const komut = yeniKomut.trim();
    await api.denemeKomutu(fikirId, komut);
    setKayitli(komut);
    setDuzenle(!komut);
  });
  const calistir = () => yap(async () => { setSonuc(await api.dene(fikirId, girdi)); });

  return (
    <section className="dene" aria-labelledby="dene-baslik">
      <h3 id="dene-baslik" className="dene-baslik">Dene</h3>
      <p className="alan-not">
        Kabul etmeden önce işi kendin çalıştır. Komut, yamalı projenin geçici bir kopyasında koşar; projene, çalışma kopyasına ve
        yamaya dokunmaz. Süre sınırı 30 sn. Her deneme kanıt paketine yazılır.
      </p>

      {duzenle ? (
        <div className="dene-komut">
          <label className="alan">
            <span className="alan-ad">Deneme komutu<span className="alan-ipucu"> proje kökünde koşar, tek satır</span></span>
            <input type="text" className="girdi--kod" value={yeniKomut} onChange={(e) => setYeniKomut(e.target.value)} disabled={mesgul}
              placeholder="node cli.mjs" spellCheck={false} autoComplete="off" />
          </label>
          <div className="dene-dugmeler">
            <button type="button" className="dugme dugme--ikincil dugme--kucuk" onClick={kaydet} disabled={mesgul || yeniKomut.trim() === kayitli}>
              Komutu kaydet
            </button>
            {kayitli && (
              <button type="button" className="dugme dugme--ikincil dugme--kucuk" disabled={mesgul} onClick={() => { setYeniKomut(kayitli); setDuzenle(false); }}>
                Vazgeç
              </button>
            )}
            {!kayitli && <span className="alan-ipucu">Projen bir komutla çalışmıyorsa (yalnızca modül) testler kanıttır; bu alanı boş bırakabilirsin.</span>}
          </div>
        </div>
      ) : (
        <p className="dene-komut-satiri">
          <span className="alan-ad">Komut</span> <code>{kayitli}</code>
          <button type="button" className="dugme dugme--ikincil dugme--kucuk" disabled={mesgul} onClick={() => setDuzenle(true)}>Değiştir</button>
        </p>
      )}

      {kayitli && !duzenle && (
        <>
          <label className="alan">
            <span className="alan-ad">Girdi<span className="alan-ipucu"> isteğe bağlı; komuta stdin'den gider</span></span>
            <textarea rows={3} className="girdi--kod" value={girdi} onChange={(e) => setGirdi(e.target.value)} disabled={mesgul}
              placeholder="merhaba   dünya" spellCheck={false} />
          </label>
          <div className="dene-dugmeler">
            <button type="button" className="dugme dugme--ikincil" onClick={calistir} disabled={mesgul}>
              <Simge ad="oynat" /> {mesgul ? "Çalışıyor..." : "Çalıştır"}
            </button>
          </div>
        </>
      )}

      {hata && <p className="hata-satiri" role="alert"><Simge ad="uyari" /> {hata}</p>}

      {sonuc && (
        <div className="dene-sonuc" aria-live="polite">
          <p className="dene-durum">
            <span className={sonuc.kod === 0 && !sonuc.zaman_asimi ? "dene-rozet dene-rozet--tamam" : "dene-rozet"}>
              {sonuc.zaman_asimi ? "Süre sınırında durduruldu" : `Çıkış kodu ${sonuc.kod}`}
            </span>
            {` · ${sonuc.sure_sn.toLocaleString("tr-TR")} sn`}{sonuc.kesildi ? " · çıktı sınırda kesildi" : ""}
            {sonuc.girdi ? "" : " · girdisiz"}
          </p>
          <pre className="kod kod--kucuk dene-cikti">{sonuc.cikti || "(çıktı yok)"}</pre>
        </div>
      )}
      {detay.denemeler.length > 1 && (
        <p className="alan-ipucu">{detay.denemeler.length} deneme yapıldı; hepsi kanıt paketinde (cikti/degisiklik-notu.md).</p>
      )}
    </section>
  );
}
