// Junior sınavı: sınav kâğıdının kendi sınaması. Model koşmaz. Her kod görevinde başlangıç durumu gizli testlerde
// kırmızı, örnek çözüm yeşildir (görev çözülebilir ve hakem ayırt ediyor); her soru görevinde örnek cevap geçer,
// yanlış alan ve uydurma atıf kalır. Hakem yardımcıları ve özet (pass^k) ayrıca sınanır.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { type Deneme, atiflariBul, baslangicHazirla, cozumUygula, degerSadelestir, eksikAraclar, degisenDosyalar, gorevOku, gorevleriYukle,
  hakemKod, hakemSoru, kirmiziIzi, komutKos, ozetle, raporMarkdown } from "../src/sinav.js";
import { KOK } from "./yardimci/ortam.js";

const SINAV = path.join(KOK, "sinav");
const gorevler = gorevleriYukle(SINAV, KOK);
const kod = gorevler.filter((g) => g.beceri !== "soru");
const sorular = gorevler.filter((g) => g.beceri === "soru");
const gecici = () => fs.mkdtempSync(path.join(os.tmpdir(), "kovan-sinav-test-"));

describe("Sınav kâğıdı", () => {
  it("görevler yüklenir: kimlikler tekil, her beceriden görev var, istekler cevabı ele vermez", () => {
    expect(gorevler.length).toBeGreaterThanOrEqual(12);
    expect(new Set(gorevler.map((g) => g.id)).size).toBe(gorevler.length);
    expect(new Set(gorevler.map((g) => g.beceri))).toEqual(new Set(["hata", "ozellik", "bos", "soru"]));
    for (const g of sorular) {
      // Soru metni cevap bloğunun alan adlarını verir, değerlerini vermez
      const blok = /```kovan-cevap\n([\s\S]*?)```/.exec(g.istek);
      expect(blok, g.id).not.toBeNull();
      for (const alan of Object.keys(g.beklenen!.alanlar)) expect(blok![1], `${g.id}: ${alan}`).toContain(`${alan}:`);
      expect(g.sil, g.id).toContain("BENIOKU.md");   // örnek klasörün benioku'su cevapları sayıyor
    }
  });

  it("bozuk görev tanımı insan diliyle reddedilir", () => {
    const d = gecici();
    const yaz = (ad: string, icerik: string) => { fs.mkdirSync(path.join(d, ad), { recursive: true }); fs.writeFileSync(path.join(d, ad, "gorev.yaml"), icerik); };
    yaz("eksik", "id: baska\nbeceri: sihir\nistek: kısa\n");
    const h = gorevOku(path.join(d, "eksik"), KOK).hatalar.join("\n");
    expect(h).toMatch(/id \(baska\) klasör adıyla aynı olmalı/);
    expect(h).toMatch(/beceri hata, ozellik, bos, soru olmalı/);
    expect(h).toMatch(/istek çok kısa/);
    yaz("kacak", "id: kacak\nbaslik: x\nbeceri: hata\ntaban: ../baska\nistek: yeterince uzun bir istek metni\ntest_komutu: npm test\ngizli_komut: x\nyazma_alani: [../src]\n");
    const k = gorevOku(path.join(d, "kacak"), KOK).hatalar.join("\n");
    expect(k).toMatch(/taban repo köküne göre bir yol olmalı/);
    expect(k).toMatch(/yazma_alani: `\.\.\/src` proje köküne göre bir yol olmalı/);
    expect(k).toMatch(/gizli\/ klasörü yok/);
    expect(gorevOku(path.join(d, "yok"), KOK).hatalar).toEqual(["yok: gorev.yaml yok"]);
    // Gereken araç: komut adı olmalı; makinede olmayan araç listelenir (görev atlanır)
    expect(k).not.toMatch(/gerekenler/);
    yaz("arac", "id: arac\nbaslik: x\nbeceri: bos\nistek: yeterince uzun bir istek metni\ngizli_komut: x\nyazma_alani: ['.']\ngerekenler: ['rm -rf x']\n");
    expect(gorevOku(path.join(d, "arac"), KOK).hatalar.join("\n")).toMatch(/gerekenler: `rm -rf x` bir komut adı olmalı/);
    expect(eksikAraclar({ gerekenler: ["bash", "kovan-olmayan-arac"] })).toEqual(["kovan-olmayan-arac"]);
    expect(gorevler.filter((g) => g.gerekenler.includes("javac")).map((g) => g.id)).toEqual(["faiz-artik-yil", "faiz-kapali-kart", "faiz-yuvarlama"]);
  });

  it("başlangıç durumu: taban + baslangic - sil; taban klasörü değişmez", () => {
    const g = gorevler.find((x) => x.id === "reeskont-ornek-veri")!;
    const d = path.join(gecici(), "p");
    baslangicHazirla(g, d);
    expect(fs.existsSync(path.join(d, "KART_REESKONT_GUNSONU.pkb"))).toBe(true);
    expect(fs.existsSync(path.join(d, "ornek-veri", "girdi.csv"))).toBe(true);
    for (const y of ["BENIOKU.md", "analiz.docx", "ornek-veri/beklenen.csv"]) expect(fs.existsSync(path.join(d, y)), y).toBe(false);
    expect(fs.existsSync(path.join(g.taban!, "ornek-veri", "beklenen.csv"))).toBe(true);
    const v = gorevler.find((x) => x.id === "taksit-vade-yil-gecisi")!;
    const d2 = path.join(gecici(), "p");
    baslangicHazirla(v, d2);
    expect(degisenDosyalar(v.taban!, d2)).toEqual(["src/vade.mjs"]);
  });
});

describe.each(kod.map((g) => ({ id: g.id, g })))("Kod görevi $id", ({ g }) => {
  it.skipIf(eksikAraclar(g).length > 0)("başlangıçta görünen testler yeşil, gizli testler kırmızı; örnek çözümle gizli testler yeşil ve çözüm yazma alanında", async () => {
    const d = gecici();
    const bas = path.join(d, "baslangic");
    baslangicHazirla(g, bas);
    const once = await hakemKod(g, bas, bas);
    expect(once.gecti, `çözülmemiş görev gizli testleri geçmemeli\n${once.gizli.cikti.slice(-1500)}`).toBe(false);
    expect(once.gizli.zaman_asimi).toBe(false);
    if (once.gorunen) expect(once.gorunen_yesil, once.gorunen.cikti.slice(-1500)).toBe(true);
    else expect(g.beceri).toBe("bos");   // boş projede "projenin kendi testleri" yoktur
    expect(once.degisen).toEqual([]);

    const coz = path.join(d, "cozum");
    baslangicHazirla(g, coz);
    cozumUygula(g, coz);
    const sonra = await hakemKod(g, coz, bas);
    expect(sonra.gecti, sonra.gizli.cikti.slice(-1500)).toBe(true);
    if (sonra.gorunen) expect(sonra.gorunen_yesil, sonra.gorunen.cikti.slice(-1500)).toBe(true);
    expect(sonra.degisen.length).toBeGreaterThan(0);
    expect(sonra.alan_disi).toEqual([]);
    // Hakem sonuca dokunmaz: gizli testler sonucun içine sızmaz
    expect(fs.existsSync(path.join(coz, "gizli"))).toBe(false);
  });
});

describe.each(sorular.map((g) => ({ id: g.id, g })))("Soru görevi $id", ({ g }) => {
  it("örnek cevap geçer; boş cevap, yanlış alan, uydurma atıf ve atıfsız cevap kalır", () => {
    const cevap = fs.readFileSync(path.join(g.dizin, "cevap.md"), "utf8");
    const h = hakemSoru(g, cevap);
    expect(h.gecti, JSON.stringify(h.denetimler.filter((x) => !x.gecti))).toBe(true);
    expect(h.puan).toBe(1);

    const bos = hakemSoru(g, "Bilmiyorum.");
    expect(bos.gecti).toBe(false);
    expect(bos.puan).toBe(0);
    expect(bos.denetimler[0].ayrinti).toContain("kovan-cevap bloğu yok");

    const ilk = Object.keys(g.beklenen!.alanlar)[0];
    const yanlis = hakemSoru(g, cevap.replace(new RegExp(`^${ilk}:.*$`, "m"), `${ilk}: yanlis-deger`));
    expect(yanlis.gecti).toBe(false);
    expect(yanlis.puan).toBeGreaterThan(0);          // kısmi puan: diğer denetimler geçer
    expect(yanlis.denetimler.find((x) => x.ad === `alan: ${ilk}`)!.ayrinti).toContain("görülen yanlis-deger");

    // Uydurma atıf: olmayan dosya ve gerçek bir dosyanın olmayan satırı
    const gercek = g.beklenen!.atiflar[0].dosya;
    const uydurma = hakemSoru(g, `${cevap}\nAyrıca bkz. YOK.pkb:3 ve ${gercek}:9999.`);
    expect(uydurma.gecti).toBe(false);
    const ayrinti = uydurma.denetimler.find((x) => x.ad === "atıflar gerçek satırlara gidiyor")!.ayrinti;
    expect(ayrinti).toContain("YOK.pkb:3: böyle bir dosya yok");
    expect(ayrinti).toContain(`${gercek}:9999: bu satırlar yok`);
    // Başlangıçta silinen dosyayı ajan göremez: ona atıf da uydurmadır
    const silinen = g.sil.find((y) => /\.(md|csv)$/.test(y) && fs.existsSync(path.join(g.taban!, y)));
    if (silinen) expect(hakemSoru(g, `${cevap}\nBkz. ${silinen}:1.`).denetimler.find((x) => x.ad === "atıflar gerçek satırlara gidiyor")!.ayrinti).toContain(`${silinen}:1: böyle bir dosya yok`);

    const atifsiz = hakemSoru(g, cevap.replace(/\.([A-Za-z]+):\d+(-\d+)?/g, ".$1"));
    expect(atifsiz.gecti).toBe(false);
    expect(atifsiz.denetimler.filter((x) => x.ad.startsWith("alan: ")).every((x) => x.gecti)).toBe(true);
  });
});

describe("Hakem yardımcıları", () => {
  it("değer sadeleştirme: tırnak, büyük harf, boşluk ve virgüllü sayı aynı sayılır", () => {
    expect(degerSadelestir(" 'A' ")).toBe("a");
    expect(degerSadelestir("9,86")).toBe(degerSadelestir(9.86));
    expect(degerSadelestir("365.0")).toBe(degerSadelestir(365));
    expect(degerSadelestir("YAZILMAZ")).toBe("yazılmaz");   // Türkçe küçültme: I -> ı
    expect(degerSadelestir("`18100`")).toBe("18100");
  });

  it("atıflar: aralık, proje/ ve kaynak/ öneki; adres ve sürüm numarası atıf sayılmaz", () => {
    const a = atiflariBul("bkz. proje/src/a.mjs:12-14, kaynak/B.pkb:5 ve B.pkb:5; sunucu 127.0.0.1:8765, sürüm 1.2.3:4");
    expect(a.map((x) => [x.dosya, x.ilk, x.son])).toEqual([["src/a.mjs", 12, 14], ["B.pkb", 5, 5], ["B.pkb", 5, 5]]);
  });

  it("kısaltılmış atıf: yalnızca dosya adı projede tek dosyaya uyuyorsa geçerli, birden çoğuna uyuyorsa belirsiz", () => {
    const g = gorevler.find((x) => x.id === "reeskont-ornek-veri")!;
    const cevap = fs.readFileSync(path.join(g.dizin, "cevap.md"), "utf8");
    // Örnek cevap yolu tam yazar; aynı satırı yalnızca dosya adıyla anmak da gerçek bir atıftır
    expect(hakemSoru(g, `${cevap}\nK0005 satırı: girdi.csv:6.`).gecti).toBe(true);
    expect(hakemSoru(g, `${cevap}\nBkz. olmayan.csv:1.`).gecti).toBe(false);
    const kok = gecici();
    for (const y of ["a/kural.sql", "b/kural.sql", "tek.sql"]) { fs.mkdirSync(path.dirname(path.join(kok, y)), { recursive: true }); fs.writeFileSync(path.join(kok, y), "bir\niki\nüç\n"); }
    const sahte = { ...g, taban: kok, beklenen: { alanlar: { x: ["1"] }, atiflar: [{ dosya: "a/kural.sql", satir: [1, 3] as [number, number] }] } };
    const blok = "```kovan-cevap\nx: 1\n```";
    expect(hakemSoru(sahte, `a/kural.sql:2 ve tek.sql:1\n${blok}`).gecti).toBe(true);
    const belirsiz = hakemSoru(sahte, `kural.sql:2\n${blok}`);
    expect(belirsiz.gecti).toBe(false);
    expect(belirsiz.denetimler.find((d) => d.ad === "atıflar gerçek satırlara gidiyor")!.ayrinti).toBe("kural.sql:2: 2 dosyaya uyuyor (a/kural.sql, b/kural.sql); yolu tam yaz");
  });

  it("kırmızı izi: 0 ile bitse de çıktıda başarısız test varsa yakalanır; geçen özet kırmızı sayılmaz", () => {
    expect(kirmiziIzi("# tests 4\n# pass 3\n# fail 1\n")).toBe("# fail 1");
    expect(kirmiziIzi("ℹ fail 2")).toBe("ℹ fail 2");
    expect(kirmiziIzi("6 test, 1 basarisiz")).toBe("6 test, 1 basarisiz");
    expect(kirmiziIzi("Tests run: 5, Failures: 1, Errors: 0, Skipped: 0")).toMatch(/Failures: 1/);
    expect(kirmiziIzi("# tests 4\n# pass 4\n# fail 0\n6 test, 0 basarisiz\nTests run: 5, Failures: 0, Errors: 0")).toBeNull();
  });

  it("komut: dar ortamda koşar (anahtar geçmez), süre dolunca öldürülür", async () => {
    process.env.KOVAN_LLM_ANAHTAR = "gizli-deger";
    try {
      const r = await komutKos('echo "anahtar=[$KOVAN_LLM_ANAHTAR]"; exit 3', os.tmpdir());
      expect(r.kod).toBe(3);
      expect(r.cikti).toContain("anahtar=[]");
    } finally {
      delete process.env.KOVAN_LLM_ANAHTAR;
    }
    const z = await komutKos("sleep 30", os.tmpdir(), 300);
    expect(z.zaman_asimi).toBe(true);
    expect(z.sure_sn).toBeLessThan(10);
  });

  it("özet: pass^k yalnızca bütün denemeleri geçen görevi sayar; rapor tabloları yazılır", () => {
    const d = (gorev: string, beceri: Deneme["beceri"], no: number, gecti: boolean): Deneme => ({
      gorev, beceri, no, gecti, hakem_gecti: gecti || (gorev === "c" && no === 1), puan: gecti ? 1 : 0, bitis: gecti ? "tamam" : "tur_siniri", durak: 2, cagri: 10, model_turu: 30, girdi_token: 1000, cikti_token: 100,
      maliyet_usd: 0.5, sure_sn: 60, ihlal: 0, alan_disi: [], not: "" });
    const o = ozetle([d("a", "hata", 1, true), d("a", "hata", 2, true), d("a", "hata", 3, true),
      d("b", "hata", 1, true), d("b", "hata", 2, false), d("b", "hata", 3, true),
      d("c", "soru", 1, false), d("c", "soru", 2, false), d("c", "soru", 3, false)]);
    expect(o).toMatchObject({ gorev_sayisi: 3, deneme_sayisi: 3 });
    expect(o.hepsi).toBeCloseTo(1 / 3);        // yalnızca a
    expect(o.en_az_bir).toBeCloseTo(2 / 3);    // a ve b
    expect(o.tek_deneme).toBeCloseTo(5 / 9);
    expect(o.beceriler.hata).toMatchObject({ gorev: 2, hepsi: 0.5 });
    expect(o.toplam).toMatchObject({ cagri: 90, girdi_token: 9000, durak: 18 });
    expect(o.takilan_dogru).toBe(1);           // c'nin ilk denemesi: sonuç doğru, Kovan tur sınırında kaldı
    expect(o.yanlis_bitti).toBe(0);
    expect(Object.keys(o.beceriler)).toEqual(["hata", "soru"]);
    expect(o.gorevler.find((g) => g.gorev === "c")).toMatchObject({ gecen: 0, hakem_gecen: 1 });
    const r = raporMarkdown(o, { mod: "deneme", tarih: "2026-01-01", surum: "0.0.0", akis: "bugünkü akış" });
    expect(r).toContain("| Tutarlı başarı (pass^3): bütün denemeleri geçen görev | %33 |");
    expect(r).toContain("| b | Hata düzeltme | 2 / 3 | 2 |");
    expect(r).toContain("| Sonucu doğru olduğu halde Kovan'ın bitiremediği deneme | 1 |");
  });
});
