// Değişiklikler: yamanın satır satır hali. Yeşil satır eklendi, kırmızı satır silindi; soldaki sayılar satırın eski ve
// yeni dosyadaki yeridir. Kaynak yamanın kendisidir (projene uygulayacağın dosya); ekranda gördüğün ile uygulanan aynıdır.
import { memo, useState } from "react";
import type { Fark, FarkDosyasi } from "../api";
import { Simge } from "./Simge";

const DURUM = {
  eklendi: { ad: "yeni", ton: "iyi" },
  degisti: { ad: "değişti", ton: "dikkat" },
  silindi: { ad: "silindi", ton: "kotu" },
} as const;
/** Dosyalar bu kadar satıra kadar açık gelir; sonrakiler kapalıdır (başlığına tıklayınca açılır). */
const ACIK_SATIR = 400;

const satirSayisi = (d: FarkDosyasi) => d.parcalar.reduce((t, p) => t + p.satirlar.length, 0);

export function FarkSayilari({ eklenen, silinen }: { eklenen: number; silinen: number }) {
  return (
    <span className="fark-sayilar">
      <span className="fark-arti" title={`${eklenen} satır eklendi`}>+{eklenen.toLocaleString("tr-TR")}</span>{" "}
      <span className="fark-eksi" title={`${silinen} satır silindi`}>−{silinen.toLocaleString("tr-TR")}</span>
    </span>
  );
}

const FarkDosyaGorunumu = memo(function FarkDosyaGorunumu({ d, acikBaslar, yamaDosyasi }: { d: FarkDosyasi; acikBaslar: boolean; yamaDosyasi: string }) {
  const [acik, setAcik] = useState(acikBaslar);
  const eskiSutun = d.durum !== "eklendi";
  const yeniSutun = d.durum !== "silindi";
  const sutun = Number(eskiSutun) + Number(yeniSutun) + 2;
  let bosNot: string | null = null;
  if (d.ayri) bosNot = d.durum === "silindi" ? "İkili ya da UTF-8 olmayan dosya silindi; projende elle silersin." : "İkili ya da UTF-8 olmayan dosya: satır satır gösterilemez. Yeni hali cikti/dosyalar/ altında.";
  else if (!d.parcalar.length) bosNot = d.kesildi ? `Bu dosyanın satırları gösterilmedi (yama büyük). Tamamı ${yamaDosyasi} dosyasında.` : d.durum === "silindi" ? "Boş dosya silindi." : "Boş dosya eklendi.";
  return (
    <details className="fark-dosya" open={acik} onToggle={(e) => setAcik(e.currentTarget.open)}>
      <summary>
        <span className="fark-yol">{d.yol}</span>
        <span className={`rozet rozet--${DURUM[d.durum].ton}`}>{DURUM[d.durum].ad}</span>
        {!d.ayri && <FarkSayilari eklenen={d.eklenen} silinen={d.silinen} />}
      </summary>
      {acik && (bosNot ? <p className="fark-bos">{bosNot}</p> : (
        <>
          <table className="fark-tablo" aria-label={`${d.yol}: eklenen ve silinen satırlar`}>
            {d.parcalar.map((p, i) => {
              const bas = d.durum === "silindi" ? p.eski_bas : p.yeni_bas;
              return (
                <tbody key={i}>
                  {(i > 0 || bas > 1) && <tr className="fark-ara"><td colSpan={sutun}>{bas.toLocaleString("tr-TR")}. satırdan</td></tr>}
                  {p.satirlar.map((s, j) => (s.tur === "not" ? (
                    <tr key={j} className="fark-satir fark-satir--not"><td colSpan={sutun}>{s.metin}</td></tr>
                  ) : (
                    <tr key={j} className={`fark-satir fark-satir--${s.tur}`}>
                      {eskiSutun && <td className="fark-no">{s.eski ?? ""}</td>}
                      {yeniSutun && <td className="fark-no">{s.yeni ?? ""}</td>}
                      <td className="fark-isaret">{s.tur === "ekle" ? "+" : s.tur === "sil" ? "−" : ""}</td>
                      <td className="fark-metin">{s.metin || " "}</td>
                    </tr>
                  )))}
                </tbody>
              );
            })}
          </table>
          {d.kesildi && <p className="fark-bos">Bu dosyanın kalanı gösterilmedi (uzun). Tamamı {yamaDosyasi} dosyasında.</p>}
        </>
      ))}
    </details>
  );
});

/** Yamadaki dosyalar: her biri başlığı (yol, durum, +/−) ve satırlarıyla. kapali verilirse hepsi kapalı gelir. */
export function FarkListesi({ fark, kapali = false }: { fark: Fark; kapali?: boolean }) {
  let toplam = 0;
  return (
    <div className="fark-liste">
      {fark.dosyalar.map((d, i) => {
        toplam += satirSayisi(d);
        return <FarkDosyaGorunumu key={d.yol} d={d} acikBaslar={!kapali && (i === 0 || toplam <= ACIK_SATIR)} yamaDosyasi={fark.dosya} />;
      })}
    </div>
  );
}

/** Teslim kapısında ve iş bittikten sonra: projene girecek değişiklik, kabul etmeden önce gözünün önünde. */
export function FarkPaneli({ fark, hata, bitti = false }: { fark: Fark | null; hata: string | null; bitti?: boolean }) {
  return (
    <section className="fark" aria-labelledby="fark-baslik">
      <h3 id="fark-baslik" className="fark-baslik">Değişiklikler</h3>
      {hata ? <p className="hata-satiri"><Simge ad="uyari" /> {hata}</p> : !fark ? <p className="bos-not">Yükleniyor...</p> : (
        <>
          <p className="alan-not">
            {fark.dosyalar.length.toLocaleString("tr-TR")} dosya, <FarkSayilari eklenen={fark.eklenen} silinen={fark.silinen} /> satır.{" "}
            {bitti ? "Kabul ettiğin yama bu." : "Kabul edersen projene girecek olan bu."} Yeşil satır eklendi, kırmızı satır silindi; asıl klasörüne dokunulmadı.
            {fark.kesildi && <> Yama büyük olduğu için bir kısmı gösterilmiyor; tamamı <code>{fark.dosya}</code> dosyasında.</>}
          </p>
          <FarkListesi fark={fark} kapali={bitti} />
        </>
      )}
    </section>
  );
}
