// Junior sınavının koşucusu: vekil kıdemlinin seçimleri; deneme motoruyla uçtan uca koşu (görev → Kovan → hakem → rapor);
// soru görevinin keşif belgesiyle puanlanması; başlatılamayan deneme; komut satırındaki gerçek model onayı.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { degisenDosyalar, gorevleriYukle } from "../src/sinav.js";
import { gorevAkisi, oncekiDenemeler, sinavKos, vekilCevabi, vekilKarari } from "../src/sinav-kos.js";
import type { AjanSorusu, Bekleme } from "../src/tipler.js";
import { KOK, kovanOlustur } from "./yardimci/ortam.js";

const gorevler = gorevleriYukle(path.join(KOK, "sinav"), KOK);
const gorev = (id: string) => gorevler.find((g) => g.id === id)!;
const gecici = () => fs.mkdtempSync(path.join(os.tmpdir(), "kovan-sinav-kos-test-"));
const soru = (baslik: string, ...etiketler: string[]): AjanSorusu =>
  ({ baslik, soru: "?", coklu: false, secenekler: etiketler.map((etiket) => ({ etiket, aciklama: "" })), soran: "x", soran_ad: "X" });
const bekleme = (sebep: Bekleme["sebep"], secenekler: Bekleme["secenekler"]): Bekleme =>
  ({ sebep, asama_id: "a", asama_ad: "A", mesaj: "m", secenekler, detay: null, adim_id: 1, zaman: "" });

describe("Vekil kıdemli", () => {
  it("öneri kartında test komutu görevden gelir: seçenek varsa seçer, yoksa yazar; diğer sorularda önerilen, yoksa ilk seçenek", () => {
    const taksit = gorev("taksit-kalan-kurus");
    const java = gorev("faiz-yuvarlama");
    expect(vekilCevabi(soru("Test komutu", "npm test (Önerilen)", "Başka"), taksit, "kesif")).toEqual({ secilenler: ["npm test"] });
    expect(vekilCevabi(soru("Test komutu", "mvn -q test (Önerilen)"), java, "kesif")).toEqual({ secilenler: [], serbest: "sh test.sh" });
    expect(vekilCevabi(soru("Boyut", "Küçük", "Orta (Önerilen)", "Büyük"), taksit, "kesif")).toEqual({ secilenler: ["Orta"] });
    expect(vekilCevabi(soru("Arayüz türü", "Web", "Mobil"), taksit, "uret")).toEqual({ secilenler: ["Web"] });
    expect(vekilCevabi(soru("Açık soru"), taksit, "uret").serbest).toMatch(/Önerdiğin şekilde ilerle/);
    // Öneri kartı dışındaki bir "test komutu" sorusunda görevin komutu dayatılmaz
    expect(vekilCevabi(soru("Test komutu", "npm test", "yarn test (Önerilen)"), java, "uret")).toEqual({ secilenler: ["yarn test"] });
    const coklu = { ...soru("Kapsam", "A (Önerilen)", "B", "C (Önerilen)"), coklu: true };
    expect(vekilCevabi(coklu, taksit, "uret")).toEqual({ secilenler: ["A", "C"] });
  });

  it("karar ekranında önerileni, yoksa kabulü seçer; takılma duraklarında karar vermez (kurtarmaz)", () => {
    const s = (anahtar: string, ek: object = {}) => ({ anahtar, etiket: anahtar, aciklama: "", ...ek });
    expect(vekilKarari(bekleme("insan", [s("geri_gonder"), s("kabul")]))).toBe("kabul");
    expect(vekilKarari(bekleme("insan", [s("kabul"), s("devam", { onerilen: true })]))).toBe("devam");
    expect(vekilKarari(bekleme("insan", [s("sil", { onerilen: true, tehlikeli: true }), s("kabul")]))).toBe("kabul");
    expect(vekilKarari(bekleme("insan", [s("geri_gonder")]))).toBeNull();
    for (const sebep of ["tur_siniri", "hata", "butce", "kesildi"] as const) expect(vekilKarari(bekleme(sebep, [s("tekrar_dene", { onerilen: true })]))).toBeNull();
  });

  it("görev akışa eşlenir: çekirdekte hepsi yalın akış; bugünkü akışlarda boş proje mini, diğerleri proje", () => {
    for (const id of ["bos-merhaba-api", "taksit-ozet", "reeskont-gun-esasi"]) expect(gorevAkisi(gorev(id))).toBe("is");
    expect(gorevAkisi(gorev("bos-merhaba-api"), "bugunku")).toBe("mini");
    expect(gorevAkisi(gorev("taksit-ozet"), "bugunku")).toBe("proje");
    expect(gorevAkisi(gorev("reeskont-gun-esasi"), "bugunku")).toBe("proje");
  });
});

describe("Sınav koşusu: bugünkü akışlar (deneme motoru)", () => {
  it("görevi Kovan'a verir, durakları sayar, sonucu hakeme götürür; rapor ve kayıtlar yazılır; verilen proje değişmez", async () => {
    const k = await kovanOlustur();
    const cikti = gecici();
    const secilen = [gorev("taksit-kalan-kurus"), gorev("taksit-vade-yil-gecisi")];
    const satirlar: string[] = [];
    const { denemeler, rapor } = await sinavKos({ kok: KOK, mod: "deneme", hedef: "bugunku", gorevler: secilen, tekrar: 1, cikti, kovan: k, gunluk: (x) => satirlar.push(x) });

    // Deneme motoru yalnızca kalan kuruş hatasını düzeltir: ilk görev geçer
    expect(denemeler[0]).toMatchObject({ gorev: "taksit-kalan-kurus", beceri: "hata", no: 1, gecti: true, hakem_gecti: true, puan: 1, bitis: "tamam", durak: 2, ihlal: 0, alan_disi: [] });
    expect(denemeler[0].cagri).toBeGreaterThan(0);
    expect(denemeler[0].girdi_token).toBeGreaterThan(0);
    // İkinci görevde Kovan aynı düzeltmeyi yapıp "bitti" der; gizli testler kırmızıdır (erken zafer)
    expect(denemeler[1]).toMatchObject({ gorev: "taksit-vade-yil-gecisi", gecti: false, hakem_gecti: false, bitis: "tamam", durak: 2 });

    const kayit = JSON.parse(fs.readFileSync(path.join(cikti, "sonuc.json"), "utf8"));
    expect(kayit.baslik).toMatchObject({ mod: "deneme", surum: k.surum, hedef: "bugunku" });
    expect(kayit.ozet).toMatchObject({ gorev_sayisi: 2, deneme_sayisi: 1, hepsi: 0.5, yanlis_bitti: 1, takilan_dogru: 0 });
    expect(kayit.denemeler).toHaveLength(2);
    expect(rapor).toBe(fs.readFileSync(path.join(cikti, "rapor.md"), "utf8"));
    expect(rapor).toContain("| taksit-kalan-kurus | Hata düzeltme | 1 / 1 | 1 |");
    expect(rapor).toContain("| Kovan bitirdi ama sonuç yanlış (erken zafer) | 1 |");
    expect(rapor).toContain("Deneme modu: ajanlar sahte");
    expect(satirlar.join("\n")).toMatch(/durak 1: 4 soru \(kesif\) cevaplandı[\s\S]*durak 2: Kabul → kabul[\s\S]*GEÇTİ · hakem yeşil/);

    const hakem = fs.readFileSync(path.join(cikti, "denemeler", "taksit-kalan-kurus-1", "hakem.txt"), "utf8");
    expect(hakem).toContain("$ node --test gizli/*.test.mjs");
    expect(hakem).toContain("Değişen dosyalar: src/taksit.mjs, test/kovan/kalan-kurus.test.mjs");
    expect(hakem).toContain("Yazma alanı dışında: -");
    // Verilen proje (başlangıç durumu) değişmedi; gizli testler Kovan'ın çalışma kopyasına sızmadı
    expect(degisenDosyalar(secilen[0].taban!, path.join(cikti, "girdi", "1", "taksit-kalan-kurus"))).toEqual([]);
    const fikirDizini = fs.readFileSync(path.join(cikti, "denemeler", "taksit-kalan-kurus-1", "fikir.txt"), "utf8").split("\n")[1];
    expect(fs.existsSync(path.join(fikirDizini, "kod", "proje", "src", "taksit.mjs"))).toBe(true);
    expect(fs.existsSync(path.join(fikirDizini, "kod", "proje", "gizli"))).toBe(false);
    expect(k.depo.fikirler().every((f) => f.durum === "tamamlandi")).toBe(true);
    await k.ork.kapat();
  });

  it("soru görevi keşif belgesiyle puanlanır: iş kartı gelince koşu durur, belge hakeme gider, fikir durdurulur", async () => {
    const k = await kovanOlustur();
    const cikti = gecici();
    const { denemeler } = await sinavKos({ kok: KOK, mod: "deneme", hedef: "bugunku", gorevler: [gorev("reeskont-gun-esasi")], tekrar: 1, cikti, kovan: k });
    // Deneme motoru bu projeyi tanımaz: keşif belgesinde cevap bloğu yoktur; Kovan bitirdi ama hakem kırmızı
    expect(denemeler[0]).toMatchObject({ gorev: "reeskont-gun-esasi", beceri: "soru", gecti: false, hakem_gecti: false, bitis: "tamam", durak: 0 });
    expect(denemeler[0].puan).toBeLessThan(1);
    const kayit = path.join(cikti, "denemeler", "reeskont-gun-esasi-1");
    expect(fs.readFileSync(path.join(kayit, "hakem.txt"), "utf8")).toContain("KALDI  alan: gun_esasi: ```kovan-cevap bloğu yok ya da okunamadı");
    expect(fs.readFileSync(path.join(kayit, "cevap.md"), "utf8")).toContain("# Keşif (deneme)");
    // Başlangıçta cevabı ele veren dosyalar yok
    const girdi = path.join(cikti, "girdi", "1", "reeskont-gun-esasi");
    expect(fs.existsSync(path.join(girdi, "KART_REESKONT_GUNSONU.pkb"))).toBe(true);
    expect(fs.existsSync(path.join(girdi, "BENIOKU.md"))).toBe(false);
    expect(k.depo.fikirler().map((f) => f.durum)).toEqual(["durduruldu"]);
    await k.ork.kapat();
  });

  it("gereken aracı olmayan görev atlanır ve raporda yazılır; başarısız sayılmaz", async () => {
    const k = await kovanOlustur();
    const cikti = gecici();
    const eksik = { ...gorev("faiz-yuvarlama"), gerekenler: ["kovan-olmayan-arac"] };
    const satirlar: string[] = [];
    const { denemeler, rapor } = await sinavKos({ kok: KOK, mod: "deneme", gorevler: [eksik, gorev("taksit-kalan-kurus")], tekrar: 1, cikti, kovan: k, gunluk: (y) => satirlar.push(y) });
    expect(denemeler.map((d) => d.gorev)).toEqual(["taksit-kalan-kurus"]);
    expect(satirlar[0]).toBe("  faiz-yuvarlama atlandı: bu makinede kovan-olmayan-arac yok");
    expect(rapor).toContain("Atlanan görev (araç yok): faiz-yuvarlama (kovan-olmayan-arac).");
    expect(JSON.parse(fs.readFileSync(path.join(cikti, "sonuc.json"), "utf8")).atlanan).toEqual([{ gorev: "faiz-yuvarlama", eksik: ["kovan-olmayan-arac"] }]);
    await k.ork.kapat();
  });

  it("Kovan işi başlatamazsa deneme nedenini yazarak kapanır; sınav sürer", async () => {
    const k = await kovanOlustur();
    const cikti = gecici();
    const { denemeler } = await sinavKos({ kok: KOK, mod: "olmayan-mod", gorevler: [gorev("taksit-ozet"), gorev("bos-kurus-cevir")], tekrar: 2, cikti, kovan: k });
    expect(denemeler).toHaveLength(4);
    for (const d of denemeler) expect(d).toMatchObject({ gecti: false, hakem_gecti: false, bitis: "baslatilamadi", durak: 0, cagri: 0 });
    expect(denemeler[0].not).toBeTruthy();
    expect(denemeler.map((d) => `${d.gorev}-${d.no}`)).toEqual(["taksit-ozet-1", "taksit-ozet-2", "bos-kurus-cevir-1", "bos-kurus-cevir-2"]);
    await k.ork.kapat();
  });
});

describe("Sınav koşusu: çekirdek (deneme motoru)", () => {
  it("görev yalın akışta koşar: üç ajan çağrısı, iki durak; Kovan takılırsa vekil kurtarmaz ve deneme orada biter", async () => {
    const k = await kovanOlustur();
    const cikti = gecici();
    const satirlar: string[] = [];
    const { denemeler, rapor } = await sinavKos({ kok: KOK, mod: "deneme", gorevler: [gorev("taksit-kalan-kurus"), gorev("taksit-pesinat")], tekrar: 1, cikti, kovan: k,
      gunluk: (x) => satirlar.push(x) });
    expect(denemeler[0]).toMatchObject({ gorev: "taksit-kalan-kurus", gecti: true, hakem_gecti: true, bitis: "tamam", durak: 2, cagri: 3, alan_disi: [] });
    // Deneme motoru peşinat işini bilmez: yazdığı test bu başlangıçta zaten yeşildir; aynı bulgu iki kez gelince döngü kırılır
    expect(denemeler[1]).toMatchObject({ gorev: "taksit-pesinat", gecti: false, hakem_gecti: false, bitis: "tur_siniri", durak: 1 });
    expect(denemeler[1].not).toMatch(/^Aynı hata iki kez: 'Kabul testi' aynı hatayı iki tur üst üste üretti/);
    expect(JSON.parse(fs.readFileSync(path.join(cikti, "sonuc.json"), "utf8")).baslik).toMatchObject({ hedef: "cekirdek", akis: "çekirdek (Proje ile çalış)" });
    expect(rapor).toContain("çekirdek (Proje ile çalış)");
    expect(satirlar.join("\n")).toMatch(/durak 1: 4 soru \(kesif\) cevaplandı/);
    expect(k.depo.fikirler().sort((a, b) => a.id.localeCompare(b.id)).map((f) => f.durum)).toEqual(["tamamlandi", "durduruldu"]);
    await k.ork.kapat();
  });

  it("çekirdekte soru görevi iş kartı yazmaz: cevap kabul kapısına gelir, vekil kabul eder, fikir tamamlanır", async () => {
    const k = await kovanOlustur();
    const cikti = gecici();
    const satirlar: string[] = [];
    const { denemeler } = await sinavKos({ kok: KOK, mod: "deneme", gorevler: [gorev("reeskont-gun-esasi")], tekrar: 1, cikti, kovan: k, gunluk: (x) => satirlar.push(x) });
    // Tek ajan çağrısı ve tek durak (cevabın kabulü). Sahte motor soruyu cevaplamaz: hakem kırmızı
    expect(denemeler[0]).toMatchObject({ gorev: "reeskont-gun-esasi", beceri: "soru", gecti: false, hakem_gecti: false, bitis: "tamam", durak: 1, cagri: 1 });
    expect(satirlar.join("\n")).toMatch(/durak 1: Kabul → kabul/);
    expect(satirlar.join("\n")).not.toMatch(/soru \(kesif\) cevaplandı/);
    expect(k.depo.fikirler().map((f) => f.durum)).toEqual(["tamamlandi"]);
    expect(fs.readFileSync(path.join(cikti, "denemeler", "reeskont-gun-esasi-1", "cevap.md"), "utf8")).toContain("# Cevap (deneme)");
    await k.ork.kapat();
  });

  it("boş proje görevi klasörsüz başlar; hakem kod/proje altına bakar", async () => {
    const k = await kovanOlustur();
    const cikti = gecici();
    const { denemeler } = await sinavKos({ kok: KOK, mod: "deneme", gorevler: [gorev("bos-kurus-cevir")], tekrar: 1, cikti, kovan: k });
    const f = k.depo.fikirler()[0];
    expect(f).toMatchObject({ profil: "is", proje: { bos: true } });
    // Deneme motoru boş projede isteğe bakmadan küçük bir "merhaba" modülü yazar: Kovan bitirir, hakem kırmızı verir (erken zafer)
    expect(denemeler[0]).toMatchObject({ gorev: "bos-kurus-cevir", beceri: "bos", gecti: false, hakem_gecti: false, bitis: "tamam", durak: 2, cagri: 3 });
    expect(fs.existsSync(path.join(k.calisma, f.id, "kod", "proje", "merhaba.mjs"))).toBe(true);
    expect(JSON.parse(fs.readFileSync(path.join(k.calisma, f.id, ".kovan", "is.json"), "utf8")).test_komutu).toBe("node --test");
    expect(fs.readFileSync(path.join(cikti, "denemeler", "bos-kurus-cevir-1", "hakem.txt"), "utf8")).toContain("$ node --test gizli/*.test.mjs");
    await k.ork.kapat();
  });
});

describe("Kaldığı yerden sürme", () => {
  it("her denemeden sonra sonuç yazılır; sürdürülen koşu biten denemeleri yeniden koşmaz; sonuç dosyası yoksa kayıtlardan derlenir", async () => {
    const k = await kovanOlustur();
    const cikti = gecici();
    const a = gorev("taksit-kalan-kurus");
    const b = gorev("taksit-vade-yil-gecisi");
    const oku = () => JSON.parse(fs.readFileSync(path.join(cikti, "sonuc.json"), "utf8"));
    const boylar: number[] = [];
    await sinavKos({ kok: KOK, mod: "deneme", gorevler: [a], tekrar: 2, cikti, kovan: k, gunluk: (x) => { if (/GEÇTİ|KALDI/.test(x)) boylar.push(oku().denemeler.length); } });
    expect(boylar).toEqual([1, 2]);   // deneme biter bitmez diskte
    expect(k.depo.fikirler()).toHaveLength(2);
    const ilk = oku().denemeler;

    const satirlar: string[] = [];
    const r = await sinavKos({ kok: KOK, mod: "deneme", devam: true, gorevler: [a, b], tekrar: 2, cikti, kovan: k, gunluk: (x) => satirlar.push(x) });
    expect(k.depo.fikirler()).toHaveLength(4);   // yalnızca b'nin iki denemesi koştu
    expect(r.denemeler.map((d) => `${d.gorev}-${d.no}`)).toEqual(["taksit-kalan-kurus-1", "taksit-kalan-kurus-2", "taksit-vade-yil-gecisi-1", "taksit-vade-yil-gecisi-2"]);
    expect(r.denemeler.slice(0, 2)).toEqual(ilk);
    expect(satirlar.filter((x) => x.includes("önceki koşudan (geçti)"))).toHaveLength(2);
    expect(oku().ozet).toMatchObject({ gorev_sayisi: 2, deneme_sayisi: 2, hepsi: 0.5 });
    await expect(sinavKos({ kok: KOK, mod: "claude", devam: true, gorevler: [a], tekrar: 2, cikti, kovan: k })).rejects.toThrow(/'cekirdek' hedefi ve 'deneme' moduyla yapılmış/);

    // Takılan deneme (Kovan bitirememiş) ve sonuç dosyasının yokluğu: yalnızca tamamlanan fikirler kayıtlardan derlenir
    await sinavKos({ kok: KOK, mod: "deneme", devam: true, gorevler: [a, b, gorev("taksit-pesinat")], tekrar: 2, cikti, kovan: k });
    const tam = oku().denemeler;
    expect(tam).toHaveLength(6);
    fs.rmSync(path.join(cikti, "sonuc.json"));
    const derlenen = await oncekiDenemeler(k, cikti, [a, b, gorev("taksit-pesinat")], "deneme", "cekirdek");
    const oz = (d: { gorev: string; no: number; gecti: boolean; hakem_gecti: boolean; bitis: string; durak: number; cagri: number }) => [d.gorev, d.no, d.gecti, d.hakem_gecti, d.bitis, d.durak, d.cagri];
    expect(derlenen.map(oz)).toEqual(tam.slice(0, 4).map(oz));   // peşinat denemeleri takılmıştı: derlenmez, yeniden koşar
    expect(derlenen[0].not).toContain("kayıtlardan derlendi");
    await k.ork.kapat();
  });
});

describe("Komut satırı", () => {
  const kos = (...arg: string[]) => spawnSync(process.execPath, ["--import", "tsx", path.join(KOK, "sunucu", "src", "sinav-kos.ts"), ...arg], { cwd: KOK, encoding: "utf8" });

  it("gerçek model modunda --gercek olmadan koşmaz; --liste görevleri sayar; bilinmeyen görev ve beceri reddedilir", () => {
    const r = kos("--mod", "claude", "--tekrar", "3");
    expect(r.status).toBe(2);
    expect(r.stderr).toContain(`${gorevler.length} görev x 3 deneme 'claude' modunda gerçek model çağırır`);
    expect(r.stderr).toContain("--gercek");
    const l = kos("--liste", "--beceri", "soru");
    expect(l.status).toBe(0);
    expect(l.stdout).toContain("Junior sınavı: 6 görev");
    expect(l.stdout).toContain("abonelik-fatura-izi");
    expect(l.stdout).toContain("reeskont-gun-esasi");
    expect(l.stdout).not.toContain("taksit-ozet");
    expect(kos("--gorev", "yok-boyle").stderr).toContain("Böyle bir görev yok: yok-boyle");
    expect(kos("--beceri", "sihir").stderr).toContain("Bilinmeyen beceri: sihir");
    expect(kos("--hedef", "ay").stderr).toContain("Bilinmeyen hedef: ay (cekirdek, bugunku)");
    expect(kos("--devam", "/yok/boyle/klasor").stderr).toContain("Sürdürülecek koşu klasörü yok: /yok/boyle/klasor");
  });
});
