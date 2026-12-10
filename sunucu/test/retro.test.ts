// Retro ve dersler (yalın akış): retro kayıtlardan derlenir (model yok); projenin sahibinin notları ders adayı olur;
// yalnızca kabul ettiği ders proje belleğine girer ve aynı projedeki sonraki işin istemine konur.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Denenen } from "../src/geri-bildirim.js";
import type { Motor } from "../src/motor.js";
import { DERS_UZUNLUK_SINIRI, ISTEM_DERS_SINIRI, NOT_BASLIGI, dersMetni, derslerBolumu, istemeGirenDersler, projeAnahtari, projeDersiEkle,
  projeDersiSil, projeDersleriOku, retroBelgesi, retroDerle, PROJE_DERS_SINIRI } from "../src/retro.js";
import type { Adim, Fikir, Karar, ProjeDersi } from "../src/tipler.js";
import { KOK, SahteMotor, bekle, bekliyor, dosya, istemi, kovanOlustur, varMi } from "./yardimci/ortam.js";

const ORNEK_PROJE = path.join(KOK, "ornekler", "proje-ornek");
const HATA = "100,00 TL 3 taksite bölününce taksitlerin toplamı 99,99 TL ediyor; kalan kuruş kayboluyor. Düzelt.";
const HOST = { host: "127.0.0.1:8765" };
const NOT = "Log mesajında kart numarası maskelenmeli";
const projeKopyasi = (ad = "taksit-hesap") => {
  const p = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "kovan-retro-test-")), ad);
  fs.cpSync(ORNEK_PROJE, p, { recursive: true });
  return p;
};
const motorlar = () => new Map<string, Motor>([["deneme", new SahteMotor("deneme")], ["claude", new SahteMotor("claude")], ["qwen-yerel", new SahteMotor("qwen-yerel", true)]]);
const KART = [{ secilenler: ["Hata düzeltme"] }, { secilenler: ["Onayla"] }, { secilenler: ["npm test"] }, { secilenler: ["Onayla"] }];
const ders = (id: string, metin: string): ProjeDersi => ({ id, metin, kanit: "k", fikir_id: id.split("/")[0], eklendi: "2026-01-01T00:00:00.000Z" });

describe("Retro ve dersler: saf işlevler", () => {
  it("ders metni: tek satıra iner; boş ya da uzun metin reddedilir", () => {
    expect(dersMetni("  Tarihler\n  yyyyMMdd   biçimindedir ")).toBe("Tarihler yyyyMMdd biçimindedir");
    expect(() => dersMetni("   ")).toThrow(/tek cümlelik bir kural/);
    expect(() => dersMetni("a".repeat(DERS_UZUNLUK_SINIRI + 1))).toThrow(/en fazla 300 karakter/);
    expect(dersMetni("a".repeat(DERS_UZUNLUK_SINIRI))).toHaveLength(DERS_UZUNLUK_SINIRI);
  });

  it("retro kayıtlardan derlenir: takılmalar, notlar, ilk seferde geçenler; önceki kararlar ve elle dersler korunur", () => {
    const adim = (asama_id: string, tip: Adim["tip"], tur: number, ek: Partial<Adim> = {}) => ({ id: 0, fikir_id: "F-001", asama_id, asama_ad: asama_id, tip, ajan: "x", ajan_ad: "x",
      tur, deneme: 1, durum: "tamam", basla: "", bitis: "", sure_sn: 2, maliyet_usd: 0, girdi_token: 0, cikti_token: 0, ajan_turu: 1, ozet: "", dosya: "", motor: null, model: null, ...ek }) as Adim;
    const karar = (baslik: string, cevap: string, ek: Partial<Karar> = {}) => ({ zaman: "z", asama_id: "kabul", asama_ad: "Kabul", soran: "Kovan", baslik, soru: "s", cevap, ...ek }) as Karar;
    const denenen = (tur: number, imza: string): Denenen => ({ asama_id: "duzeltme", tur, zaman: "z", imza, ne_yapildi: "x", gorulen: `beklenen 302, görülen 200 (${tur})` });
    const girdi = {
      fikir: { id: "F-001", maliyet_usd: 0.4 } as Fikir, sonuc: "teslimde" as const, zaman: "2026-01-01T00:00:00.000Z",
      asamalar: [{ id: "kesif", ad: "İş kartı" }, { id: "kiran-test", ad: "Kabul testi" }, { id: "duzeltme", ad: "Kod" }],
      adimlar: [adim("kesif", "uret", 1), adim("kiran-test", "uret", 1), adim("duzeltme", "uret", 1), adim("duzeltme", "uret", 2), adim("duzeltme", "uret", 3),
        adim("duzeltme", "sistem", 2, { durum: "ihlal", ozet: "Yazılımcı kilitli dosyalara dokundu", asama_ad: "Kod", sure_sn: 0 })],
      kararlar: [karar("Test komutu", "npm test"), karar(NOT_BASLIGI, ` ${NOT} `), karar(NOT_BASLIGI, "ekip notu", { karar_veren: "ekip" }), karar(NOT_BASLIGI, "İkinci not")],
      denenenler: [denenen(1, "a"), denenen(2, "a")],
      yuklenen: [ders("F-000/N1", "eski ders")], onceki: null,
    };
    const r = retroDerle(girdi);
    expect(r.sayilar).toEqual({ ajan_cagrisi: 5, kirmizi_tur: 2, not: 2, sure_sn: 10, maliyet_usd: 0.4 });
    expect(r.takilmalar.map((t) => `${t.asama_ad} ${t.tur}: ${t.ne}`)).toEqual(["Kod 1: Testler kırmızı kaldı", "Kod 2: Aynı hata iki tur üst üste geldi", "Kod 2: Sınır ihlali"]);
    expect(r.duzeltmeler.map((d) => d.not)).toEqual([NOT, "İkinci not"]);
    expect(r.ilk_seferde).toEqual(["İş kartı", "Kabul testi"]);
    expect(r.yuklenen_dersler).toEqual(["F-000/N1"]);
    expect(r.adaylar).toEqual([
      { id: "N1", metin: NOT, kanit: "Kabul: projenin sahibinin notu", kaynak: "not", karar: "bekliyor" },
      { id: "N2", metin: "İkinci not", kanit: "Kabul: projenin sahibinin notu", kaynak: "not", karar: "bekliyor" }]);

    // Yeniden derleme: kabul edilen adayın düzeltilmiş metni ve kararı, elle yazılan ders korunur
    const onceki = { ...r, adaylar: [{ ...r.adaylar[0], metin: "Düzeltilmiş", karar: "kabul" as const }, r.adaylar[1],
      { id: "E1", metin: "Elle", kanit: "Projenin sahibi yazdı", kaynak: "elle" as const, karar: "kabul" as const }] };
    const r2 = retroDerle({ ...girdi, sonuc: "kabul_edildi", onceki });
    expect(r2.adaylar.map((a) => `${a.id} ${a.metin} ${a.karar}`)).toEqual(["N1 Düzeltilmiş kabul", "N2 İkinci not bekliyor", "E1 Elle kabul"]);

    const belge = retroBelgesi(r2, "Kalan kuruş");
    expect(belge).toContain("# Kalan kuruş: retro");
    expect(belge).toContain("model yazmadı");
    expect(belge).toContain("| Kod | 2 | Aynı hata iki tur üst üste geldi | beklenen 302, görülen 200 (2) |");
    expect(belge).toContain("| N1 | Düzeltilmiş | Kabul: projenin sahibinin notu | kabul |");
    expect(belge).toContain("- Sonuç: kabul edildi");
    expect(retroBelgesi(retroDerle({ ...girdi, kararlar: [], denenenler: [], adimlar: [] }), "x")).toMatch(/Takılma yok\.[\s\S]*Not yazmadın\.[\s\S]*Ders adayı yok\./);
  });

  it("proje belleği: aynı klasör aynı bellek; ekle, güncelle, sil; sınır dolunca yeni ders reddedilir", () => {
    const calisma = fs.mkdtempSync(path.join(os.tmpdir(), "kovan-bellek-"));
    const proje = path.join(calisma, "..", "bir-proje");
    expect(projeAnahtari(proje)).toBe(projeAnahtari(path.join(proje, ".", "alt", "..")));
    expect(projeAnahtari(proje)).not.toBe(projeAnahtari(`${proje}-2`));
    expect(projeDersleriOku(calisma, proje)).toEqual([]);
    projeDersiEkle(calisma, proje, ders("F-001/N1", "bir"));
    projeDersiEkle(calisma, proje, ders("F-001/N1", "bir (düzeltildi)"));
    projeDersiEkle(calisma, proje, ders("F-002/E1", "iki"));
    expect(projeDersleriOku(calisma, proje).map((d) => d.metin)).toEqual(["bir (düzeltildi)", "iki"]);
    expect(projeDersleriOku(calisma, `${proje}-2`)).toEqual([]);
    expect(projeDersiSil(calisma, proje, "F-001/N1")).toBe(true);
    expect(projeDersiSil(calisma, proje, "F-001/N1")).toBe(false);
    for (let i = 0; i < PROJE_DERS_SINIRI - 1; i++) projeDersiEkle(calisma, proje, ders(`F-003/E${i}`, `ders ${i}`));
    expect(() => projeDersiEkle(calisma, proje, ders("F-004/E1", "fazla"))).toThrow(/Bu projede 40 ders var/);
    projeDersiEkle(calisma, proje, ders("F-002/E1", "iki (güncellendi)"));   // var olan ders sınır doluyken de güncellenir
    expect(projeDersleriOku(calisma, proje)).toHaveLength(PROJE_DERS_SINIRI);
  });

  it("isteme giren dersler: en yeniler karakter sınırına kadar; bölüm kimlikleriyle yazılır", () => {
    const uzun = Array.from({ length: 12 }, (_, i) => ders(`F-00${i}/N1`, `${i}`.padEnd(280, "x")));
    const secilen = istemeGirenDersler(uzun);
    expect(secilen.length).toBeGreaterThan(0);
    expect(secilen.length).toBeLessThan(uzun.length);
    expect(secilen.at(-1)!.id).toBe(uzun.at(-1)!.id);
    expect(secilen.reduce((t, d) => t + d.metin.length, 0)).toBeLessThanOrEqual(ISTEM_DERS_SINIRI);
    expect(derslerBolumu([])).toEqual([]);
    expect(derslerBolumu([ders("F-001/N1", "Tarihler yyyyMMdd")]).join("\n")).toMatch(/### Proje dersleri[\s\S]*- \[F-001\/N1\] Tarihler yyyyMMdd/);
  });
});

describe("Retro ve dersler: yalın akışta", () => {
  it("teslimde retro yazılır; not ders adayı olur; kabul edilen ders aynı projedeki sonraki işin istemine girer", async () => {
    const k = await kovanOlustur({ motorlar: motorlar() });
    const proje = projeKopyasi();
    const fid = await k.ork.yeniFikir("Kalan kuruş", HATA, "is", "deneme", { proje });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    // Teslimden önce retro da ders de yok
    expect(k.ork.fikirDetayi(fid)).toMatchObject({ retro: null, ders_acik: false, proje_dersleri: [] });
    expect(() => k.ork.dersYaz(fid, "erken ders")).toThrow(/yalnızca teslim kapısında ya da iş tamamlandıktan sonra/);

    k.ork.cevapla(fid, KART);
    await bekle(k, fid, bekliyor("insan"), 60_000);
    let d = k.ork.fikirDetayi(fid);
    expect(d.ders_acik).toBe(true);
    expect(d.retro).toMatchObject({ sonuc: "teslimde", adaylar: [], yuklenen_dersler: [], duzeltmeler: [] });
    expect(d.retro!.ilk_seferde).toEqual(["İş kartı", "Kabul testi", "Kod"]);
    expect(d.retro!.sayilar.ajan_cagrisi).toBeGreaterThanOrEqual(3);
    expect(dosya(k, fid, "belgeler/retro.md")).toContain("Ders adayı yok.");
    // İlk işte isteme ders girmez
    expect(istemi(k, fid, d.adimlar.find((s) => s.asama_id === "kesif" && s.tip === "uret")!.id)).not.toContain("### Proje dersleri");

    // Notla geri gönderme: not, bir sonraki teslimde ders adayı olarak gelir
    k.ork.kararVer(fid, "geri_gonder", NOT);
    await bekle(k, fid, (f) => f.durum === "bekliyor" && f.bekleme?.sebep === "insan" && k.ork.fikirDetayi(fid).retro?.adaylar.length === 1, 60_000);
    d = k.ork.fikirDetayi(fid);
    expect(d.retro!.adaylar).toEqual([{ id: "N1", metin: NOT, kanit: "Kabul: projenin sahibinin notu", kaynak: "not", karar: "bekliyor" }]);
    expect(d.retro!.duzeltmeler.map((x) => x.not)).toEqual([NOT]);
    expect(d.proje_dersleri).toEqual([]);   // karar verilmeden belleğe hiçbir şey girmez

    // Karar yalnızca insandan: kabul (metni düzelterek), elle ders, at
    expect(() => k.ork.dersKarari(fid, "N9", "kabul")).toThrow(/Böyle bir ders adayı yok: N9/);
    expect(() => k.ork.dersKarari(fid, "N1", "belki")).toThrow(/'kabul' ya da 'at'/);
    expect(() => k.ork.dersYaz(fid, "  ")).toThrow(/tek cümlelik bir kural/);
    k.ork.dersKarari(fid, "N1", "kabul", "Log satırlarında kart numarası maskelenir");
    const y = await k.app.inject({ method: "POST", url: `/api/fikirler/${fid}/dersler`, headers: HOST, payload: { metin: "Tarihler yyyyMMdd biçimindedir" } });
    expect(y.statusCode).toBe(200);
    expect(y.json().adaylar.map((a: { id: string }) => a.id)).toEqual(["N1", "E1"]);
    expect((await k.app.inject({ method: "POST", url: `/api/fikirler/${fid}/dersler`, headers: { ...HOST, origin: "https://kotu.example" }, payload: { metin: "x" } })).statusCode).toBe(403);
    d = k.ork.fikirDetayi(fid);
    expect(d.proje_dersleri.map((x) => `${x.id}: ${x.metin}`)).toEqual([`${fid}/N1: Log satırlarında kart numarası maskelenir`, `${fid}/E1: Tarihler yyyyMMdd biçimindedir`]);
    expect(dosya(k, fid, "belgeler/retro.md")).toContain("| N1 | Log satırlarında kart numarası maskelenir | Kabul: projenin sahibinin notu | kabul |");
    // Bellek çalışma klasöründe, fikirlerin dışında durur; verilen proje klasörüne yazılmaz
    expect(fs.existsSync(path.join(path.dirname(d.klasor), ".bellek"))).toBe(true);
    expect(fs.readdirSync(proje).some((ad) => /bellek|ders|retro/i.test(ad))).toBe(false);

    // Kabul: retro "kabul edildi" olur, kararlar korunur; iş bittikten sonra da ders yazılabilir ve atılabilir
    k.ork.kararVer(fid, "kabul", "");
    await bekle(k, fid, (f) => f.durum === "tamamlandi");
    d = k.ork.fikirDetayi(fid);
    expect(d.retro).toMatchObject({ sonuc: "kabul_edildi" });
    expect(d.retro!.adaylar.map((a) => `${a.id} ${a.karar}`)).toEqual(["N1 kabul", "E1 kabul"]);
    expect(d.ders_acik).toBe(true);
    const at = await k.app.inject({ method: "POST", url: `/api/fikirler/${fid}/dersler`, headers: HOST, payload: { id: "E1", karar: "at" } });
    expect(at.json().adaylar.find((a: { id: string }) => a.id === "E1").karar).toBe("atildi");
    expect(k.ork.fikirDetayi(fid).proje_dersleri.map((x) => x.id)).toEqual([`${fid}/N1`]);
    k.ork.dersKarari(fid, "E1", "kabul");   // atılan ders geri alınabilir

    // Aynı projede ikinci iş: dersler her aşamanın istemine girer ve retroda "yüklenen" olarak görünür
    const fid2 = await k.ork.yeniFikir("İkinci iş", HATA, "is", "deneme", { proje });
    await bekle(k, fid2, bekliyor("ajan_sorusu"));
    k.ork.cevapla(fid2, KART);
    await bekle(k, fid2, bekliyor("insan"), 60_000);
    const d2 = k.ork.fikirDetayi(fid2);
    for (const asama of ["kesif", "kiran-test", "duzeltme"]) {
      const istem = istemi(k, fid2, d2.adimlar.find((s) => s.asama_id === asama && s.tip === "uret")!.id);
      expect(istem).toContain("### Proje dersleri");
      expect(istem).toContain(`- [${fid}/N1] Log satırlarında kart numarası maskelenir`);
      expect(istem).toContain(`- [${fid}/E1] Tarihler yyyyMMdd biçimindedir`);
    }
    expect(d2.retro!.yuklenen_dersler).toEqual([`${fid}/N1`, `${fid}/E1`]);
    expect(dosya(k, fid2, "belgeler/retro.md")).toContain(`Bu işe yüklenen proje dersleri: ${fid}/N1, ${fid}/E1`);

    // Başka bir işten gelen ders de silinebilir; silinen ders başlamış işin istemini değiştirmez, sonraki işe girmez
    const sil = await k.app.inject({ method: "POST", url: `/api/fikirler/${fid2}/proje-dersi-sil`, headers: HOST, payload: { id: `${fid}/N1` } });
    expect(sil.json().map((x: { id: string }) => x.id)).toEqual([`${fid}/E1`]);
    expect(() => k.ork.projeDersiniSil(fid2, `${fid}/N1`)).toThrow(/Bu projede böyle bir ders yok/);
    expect(k.ork.fikirDetayi(fid).retro!.adaylar.find((a) => a.id === "N1")!.karar).toBe("kabul");   // başka işin retrosuna dokunulmaz
    expect(k.ork.fikirDetayi(fid2).retro!.yuklenen_dersler).toEqual([`${fid}/N1`, `${fid}/E1`]);

    // Başka bir proje klasörü: bellek ayrıdır, isteme ders girmez
    const fid3 = await k.ork.yeniFikir("Başka proje", HATA, "is", "deneme", { proje: projeKopyasi("baska-proje") });
    const f3 = await bekle(k, fid3, bekliyor("ajan_sorusu"));
    expect(f3.durum).toBe("bekliyor");
    const d3 = k.ork.fikirDetayi(fid3);
    expect(istemi(k, fid3, d3.adimlar.find((s) => s.asama_id === "kesif" && s.tip === "uret")!.id)).not.toContain("### Proje dersleri");
    expect(d3.proje_dersleri).toEqual([]);
  }, 180_000);

  it("boş projede dersin taşınacağı bir proje yoktur: ders reddedilir", async () => {
    const k = await kovanOlustur({ motorlar: motorlar() });
    const fid = await k.ork.yeniFikir("Boş", "Boş bir Node projesine tek bir modül yaz.", "is", "deneme", { bos_proje: true });
    await bekle(k, fid, (f) => f.durum === "bekliyor");
    expect(k.ork.fikirDetayi(fid)).toMatchObject({ ders_acik: false, proje_dersleri: [] });
    expect(() => k.ork.dersYaz(fid, "ders")).toThrow(/proje klasörüyle başlamadı/);
    expect(() => k.ork.projeDersiniSil(fid, "F-001/N1")).toThrow(/proje klasörüyle başlamadı/);
    expect(varMi(k, fid, ".kovan/retro.json")).toBe(false);   // retro teslimde yazılır; henüz iş kartındayız
  }, 60_000);
});
