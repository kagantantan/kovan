// Bir fikrin sayfası: başlık ve ölçüler, petek şeridi, karar yuvası, zaman çizelgesi ve dosyalar.
import { useMemo, useState } from "react";
import { api, type DurumYaniti, type FikirDetayi, type Katilim, type Mod } from "../api";
import { FIKIR_DURUMU, IS_BOYUTU, IS_TURU, KATILIM_ACIKLAMA, KATILIM_ADI, MOD_ADI, para, sure } from "../bicim";
import { BuyukBirader } from "./BuyukBirader";
import { SohbetPaneli } from "./SohbetPaneli";
import { git, useYokla } from "../kullan";
import { DosyaGorunumu } from "./DosyaGorunumu";
import { GelisimPaneli } from "./GelisimPaneli";
import { DenePaneli } from "./DenePaneli";
import { DersPaneli } from "./DersPaneli";
import { FarkPaneli } from "./FarkPaneli";
import { KararPaneli } from "./KararPaneli";
import { Petek } from "./Petek";
import { PlanTablosu } from "./PlanTablosu";
import { Simge } from "./Simge";
import { SoruPaneli } from "./SoruPaneli";
import { ZamanCizelgesi } from "./ZamanCizelgesi";

interface Props {
  id: string;
  durum: DurumYaniti | null;
  ajanAdlari: Map<string, string>;
  onDegisti: () => void;
}

function ilkDosya(d: FikirDetayi): string | null {
  const uretilen = [...d.adimlar].reverse().find((a) => a.tip === "uret" && a.dosya.startsWith("belgeler/"));
  if (uretilen) return `belgeler/${uretilen.dosya.split("/").pop()!.replace(/-adim\d+\.md$/, ".md")}`;
  return d.dosyalar.belgeler[0]?.yol ?? null;
}

export function FikirSayfasi({ id, durum, ajanAdlari, onDegisti }: Props) {
  const [aralik, setAralik] = useState(1500);
  const { veri, hata, yenile } = useYokla(async () => {
    const d = await api.fikir(id);
    // Çalışırken ve bir konuşma cevabı beklenirken sık sor
    setAralik(d.fikir.durum === "calisiyor" || d.fikir.durum === "sirada" || d.sohbet?.some((m) => m.durum === "bekliyor") ? 1500 : 4000);
    return d;
  }, aralik, id);
  // Yamanın satır satır hali. Yama her teslimde yeniden yazılır; durum ya da kapı değişince yeniden istenir
  const farkAnahtari = veri?.yama ? `${id}:fark:${veri.fikir.durum}:${veri.bekleme?.adim_id ?? ""}` : `${id}:fark:yok`;
  const { veri: fark, hata: farkHatasi } = useYokla(() => (veri?.yama ? api.fark(id) : Promise.resolve(null)), null, farkAnahtari);
  // Bu işe giren proje haritası (işin ilk isteminde sabitlenir; sonra değişmez)
  const { veri: isHaritasi } = useYokla(() => (veri?.harita ? api.fikirHaritasi(id) : Promise.resolve(null)), null, `${id}:harita:${veri?.harita?.zaman ?? "yok"}`);
  const [odak, setOdak] = useState<string | null>(null);
  const [secili, setSecili] = useState<string | null>(null);
  const [eylemHatasi, setEylemHatasi] = useState<string | null>(null);

  const yerelMi = useMemo(() => (motor: string) => Boolean(durum?.motorlar[motor]?.yerel), [durum]);
  const asamaAdlari = useMemo(() => new Map((veri?.asamalar ?? []).map((a) => [a.id, a.ad])), [veri?.asamalar]);

  if (hata && !veri) return <div className="sayfa-mesaj"><p className="hata-satiri"><Simge ad="uyari" /> {hata}</p></div>;
  if (!veri) return <div className="sayfa-mesaj"><p className="bos-not">Yükleniyor...</p></div>;

  const f = veri.fikir;
  const seciliDosya = secili ?? ilkDosya(veri);
  const calisan = f.durum === "calisiyor" || f.durum === "sirada";
  const bitti = () => { void yenile(); onDegisti(); };

  const eylem = async (is: () => Promise<unknown>) => {
    setEylemHatasi(null);
    try { await is(); bitti(); } catch (e) { setEylemHatasi((e as Error).message); }
  };

  const cagrilar = Object.entries(veri.motor_cagrilari);
  const claudeSayisi = cagrilar.filter(([m]) => m === "claude").reduce((t, [, n]) => t + n, 0);
  const yerelSayisi = cagrilar.filter(([m]) => yerelMi(m)).reduce((t, [, n]) => t + n, 0);
  const doluluk = f.butce_usd ? Math.min(1, f.maliyet_usd / f.butce_usd) : 0;
  const siradakiler = veri.asamalar.filter((a) => a.durum === "bekleyen").map((a) => a.ad);
  const ekipKarari = veri.kararlar.filter((k) => k.karar_veren === "ekip").length;
  // Büyük Birader'in bakışı: o anki aşamanın şeritteki yeri (-1 en sol, 1 en sağ)
  const simdikiIdx = veri.asamalar.findIndex((a) => a.durum !== "tamam" && a.durum !== "atlandi");
  const bakis = veri.asamalar.length > 1 ? ((simdikiIdx < 0 ? veri.asamalar.length - 1 : simdikiIdx) / (veri.asamalar.length - 1)) * 2 - 1 : 0;

  return (
    <div className="fikir">
      <header className="fikir-ust">
        <div className="fikir-baslik-satir">
          <h1 className="fikir-baslik">{f.baslik}</h1>
          <div className="fikir-eylem">
            {(calisan || f.durum === "bekliyor") && (
              <button type="button" className="dugme dugme--ikincil" onClick={() => eylem(() => api.durdur(id))}>
                <Simge ad="dur" /> Durdur
              </button>
            )}
            {f.durum === "durduruldu" && (
              <button type="button" className="dugme dugme--birincil" onClick={() => eylem(() => api.devam(id))}>
                <Simge ad="oynat" /> Devam ettir
              </button>
            )}
            <button type="button" className="dugme dugme--ikincil" title={`Bu makinede: ${veri.klasor}`}
              onClick={() => eylem(() => api.klasorAc(id, veri.yama ? "cikti" : veri.dosyalar.kod.length ? "kod" : ""))}>
              <Simge ad="klasor" /> {veri.yama ? "Yamayı aç" : veri.dosyalar.kod.length ? "Kodu aç" : "Klasörü aç"}
            </button>
            {!calisan && (
              <button type="button" className="dugme dugme--ikincil" title="Listeden kaldırır; klasörü çöp kutusuna (calisma/.cop/) taşınır"
                onClick={async () => {
                  if (!window.confirm(`${f.id} "${f.baslik}" silinsin mi?\n\nListeden kalkar; klasörü calisma/.cop/ altına taşınır, oradan geri alınabilir.`)) return;
                  setEylemHatasi(null);
                  try { await api.sil(id); onDegisti(); git("/fikirler"); } catch (e) { setEylemHatasi((e as Error).message); }
                }}>
                <Simge ad="cop" /> Sil
              </button>
            )}
          </div>
        </div>
        <dl className="olculer">
          <div className={`olcu olcu--durum olcu--${f.durum}`}><dt>Durum</dt><dd>{FIKIR_DURUMU[f.durum]}</dd></div>
          <div className="olcu"><dt>Akış</dt><dd>{veri.akis_ad}
            {(f.surum ?? 1) > 1 && <span className="olcu-ek"> sürüm {f.surum}{f.temel_fikir ? <>, <a href={`#/fikirler/${f.temel_fikir}`}>{f.temel_fikir}</a> üzerine</> : null}</span>}
          </dd></div>
          <div className="olcu"><dt>Mod</dt><dd>
            {calisan || !durum ? MOD_ADI[f.motor] : (
              <select className="olcu-secim" value={f.motor} aria-label="Mod" title="Sonraki ajan çağrıları seçilen modda çalışır"
                onChange={(e) => eylem(() => api.modDegistir(id, e.target.value as Mod))}>
                {durum.modlar.map((m) => <option key={m} value={m}>{MOD_ADI[m]}</option>)}
              </select>
            )}
          </dd></div>
          {veri.yalin ? <div className="olcu" title={veri.is?.tur === "soru" ? "İş bir soru: kod ve test değişmez; tek kapı cevabın kabulüdür." : "Bu akışta iki kapı var: iş kartının onayı ve sondaki kabul."}><dt>Kapılar</dt><dd>{veri.is?.tur === "soru" ? "Cevabın kabulü" : "İş kartı ve kabul"}</dd></div>
          : <div className="olcu" title={KATILIM_ACIKLAMA[f.katilim ?? "sonda"]}><dt>Onay kapıları</dt><dd>
            <select className="olcu-secim" value={f.katilim ?? "sonda"} aria-label="Onay kapıları" title="Sonraki aşama sonlarından itibaren geçerli"
              onChange={(e) => eylem(() => api.katilimDegistir(id, e.target.value as Katilim))}>
              {Object.entries(KATILIM_ADI).map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}
            </select>
          </dd></div>}
          {f.proje && (
            <div className="olcu" title={f.proje.bos ? "Boş projeyle başlandı; iş sıfırdan yazılıyor, sonuç yama dosyası." : `Çalışma kopyası; asıl klasöre dokunulmaz: ${f.proje.yol}`}>
              <dt>Proje</dt>
              {f.proje.bos ? <dd>Boş proje</dd>
                : <dd>{f.proje.dosya_sayisi.toLocaleString("tr-TR")} dosya<span className="olcu-ek">, {f.proje.satir.toLocaleString("tr-TR")} satır</span></dd>}
            </div>
          )}
          {veri.harita && (
            <div className="olcu" title={`Ajanların istemine giren proje haritası: dosya başına kısa not. Notları bir model yazdı; ajanlar dosyayı değiştirmeden önce yine okur. ` +
              (veri.harita.dosya < veri.harita.toplam ? `Haritadaki ${veri.harita.toplam} nottan ${veri.harita.toplam - veri.harita.dosya} tanesi dosya sonradan değiştiği için işe girmedi. ` : "") +
              "Tamamı Belgeler sekmesinde: Proje haritası."}>
              <dt>Harita</dt>
              <dd>{veri.harita.dosya.toLocaleString("tr-TR")} dosya notu{veri.harita.dosya < veri.harita.toplam && <span className="olcu-ek">, {veri.harita.toplam - veri.harita.dosya} not eskimiş</span>}</dd>
            </div>
          )}
          {veri.is && (
            <div className="olcu" title={veri.is.tur === "soru" ? veri.is.gerekce : `${veri.is.gerekce} Test komutu: ${veri.is.test_komutu}`}>
              <dt>İş</dt>
              <dd>{IS_TURU[veri.is.tur]}{veri.is.tur === "soru"
                ? <span className="olcu-ek">, kod ve test değişmez</span>
                : <span className="olcu-ek">, {veri.yalin ? `${veri.is.kabul?.length ?? 0} kabul ölçütü` : IS_BOYUTU[veri.is.boyut]}, {Object.keys(veri.is.taraflar).map((t) => t.toUpperCase()).join(" + ")}</span>}</dd>
            </div>
          )}
          {veri.yama && (
            <div className="olcu" title="Projene uygulayacağın yama; Yama sekmesinde OKU dosyası nasıl uygulanacağını anlatır.">
              <dt>Yama</dt>
              <dd>{veri.yama.dosyalar.length} dosya{veri.yama.dosyalar.some((x) => x.ayri) && <span className="olcu-ek">, {veri.yama.dosyalar.filter((x) => x.ayri).length} ayrı</span>}</dd>
            </div>
          )}
          {f.kaynak && (
            <div className="olcu" title={`Kilitli, salt okunur kopya. Alındığı yer: ${f.kaynak.yollar.join(", ")}`}>
              <dt>{f.proje ? "Ekler" : "Mevcut sistem"}</dt>
              <dd>{f.kaynak.dosya_sayisi.toLocaleString("tr-TR")} dosya<span className="olcu-ek">, {f.kaynak.satir.toLocaleString("tr-TR")} satır</span></dd>
            </div>
          )}
          <div className="olcu">
            <dt>Ajan çağrısı</dt>
            <dd>{veri.ajan_cagrisi}
              {f.motor === "hibrit" && veri.ajan_cagrisi > 0 && <span className="olcu-ek"> Claude {claudeSayisi}, yerel {yerelSayisi}</span>}
            </dd>
          </div>
          {veri.kararlar.length > 0 && (
            <div className="olcu" title="Ajan soruları önce ekipte oylanır; oybirliği çıkarsa sana sorulmaz.">
              <dt>Kararlar</dt><dd>ekip {ekipKarari}, sen {veri.kararlar.length - ekipKarari}</dd>
            </div>
          )}
          <div className="olcu"><dt>Ajanların çalıştığı süre</dt><dd>{sure(veri.aktif_sure_sn)}</dd></div>
          <div className="olcu olcu--butce" title="Abonelikte faturalanmaz; kullanım limitinden ne kadar yediğini gösterir.">
            <dt>Kullanım / bütçe</dt>
            <dd>{para(f.maliyet_usd)} / {para(f.butce_usd)}</dd>
            <div className="butce-cizgi" aria-hidden="true"><span style={{ width: `${doluluk * 100}%` }} /></div>
          </div>
        </dl>
        <p className="fikir-klasor">
          Çıktılar bu makinede: <code>{veri.klasor}</code> · {f.proje ? <>projenin çalışma kopyası <code>kod/proje/</code>, yama <code>cikti/</code></> : <>ürün kodu <code>kod/</code></>}, belgeler <code>belgeler/</code>
          {f.kaynak && <>, {f.proje ? "eklerin" : "mevcut sistemin"} kilitli kopyası <code>kod/kaynak/</code></>}
          {veri.adrler.length > 0 && <>, ADR'ler <code>kod/adr/</code></>}
        </p>
        {eylemHatasi && <p className="hata-satiri" role="alert"><Simge ad="uyari" /> {eylemHatasi}</p>}
      </header>

      {veri.birader_acik && (
        <BuyukBirader degerlendirmeler={veri.birader} bakis={bakis}
          bakiyor={veri.adimlar.some((a) => a.ajan === "buyuk-birader" && a.tip === "inceleme" && a.durum === "calisiyor")} />
      )}
      <Petek hucreler={veri.asamalar} tur={f.tur} ekTur={f.ek_tur} yerelMi={yerelMi} odak={odak}
        onSec={(a) => setOdak((o) => (o === a ? null : a))} etiket={`${veri.akis_ad} akışının aşamaları`} />
      {f.durum !== "tamamlandi" && siradakiler.length > 0 && (
        <p className="sirada"><span className="sirada-ad">Sırada</span> {siradakiler.slice(0, 7).join(" → ")}{siradakiler.length > 7 ? ` → +${siradakiler.length - 7}` : ""}</p>
      )}

      {f.durum === "bekliyor" && veri.bekleme && (veri.bekleme.sebep === "ajan_sorusu"
        ? <SoruPaneli key={veri.bekleme.adim_id} fikirId={id} bekleme={veri.bekleme} onBitti={bitti} />
        : <KararPaneli key={veri.bekleme.adim_id} fikirId={id} bekleme={veri.bekleme} onBitti={bitti}
            ek={veri.fark_acik || veri.dene_acik || veri.ders_acik ? (
              <>
                {veri.fark_acik && <FarkPaneli fark={fark} hata={farkHatasi} />}
                {veri.dene_acik && <DenePaneli fikirId={id} detay={veri} onBitti={() => void yenile()} />}
                {veri.ders_acik && <DersPaneli fikirId={id} detay={veri} onBitti={() => void yenile()} />}
              </>
            ) : null} />)}
      <SohbetPaneli fikirId={id} detay={veri} onBitti={bitti} />
      {f.durum === "tamamlandi" && veri.fark_acik && <FarkPaneli fark={fark} hata={farkHatasi} bitti />}
      {f.durum === "tamamlandi" && veri.ders_acik && <DersPaneli fikirId={id} detay={veri} onBitti={() => void yenile()} />}
      {veri.plan && <PlanTablosu plan={veri.plan} onSec={(a) => setOdak(a)} />}
      {f.durum === "tamamlandi" && f.proje && veri.yama && (
        <p className="sirada"><span className="sirada-ad">Sonraki adım</span> Yamayı projene uygula: proje kökünde <code>git apply {veri.klasor}/{veri.yama.dosya}</code>.
          Ayrıntı Yama sekmesindeki OKU dosyasında. Sonraki istek için aynı projeyle yeni bir iş başlat.</p>
      )}
      {f.durum === "tamamlandi" && !f.proje && <GelisimPaneli key={`${f.id}-${veri.gelisim.length}-${f.sonraki_surum ?? ""}`} detay={veri} onBitti={bitti} />}

      <div className="calisma-alani">
        <section className="panel panel--cizelge" aria-label="Zaman çizelgesi">
          <h2 className="panel-baslik">Zaman çizelgesi</h2>
          <ZamanCizelgesi adimlar={veri.adimlar} asamaAdlari={asamaAdlari} yerelMi={yerelMi} odak={odak}
            seciliDosya={seciliDosya} onDosya={setSecili} />
        </section>
        <section className="panel panel--dosyalar" aria-label="Dosyalar">
          <DosyaGorunumu fikirId={id} detay={veri} fark={fark} harita={isHaritasi?.harita ?? null} secili={seciliDosya} onSec={setSecili} ajanAdlari={ajanAdlari} canli={calisan} />
        </section>
      </div>
    </div>
  );
}
