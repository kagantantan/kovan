// Yalın akış (Proje ile çalış): akış şeması; iş kartı ve kabul ölçütleri; kurulsuz uçtan uca koşu ve kanıt paketi;
// kırmızı testte beklenen/görülen bulgusu, denenenler ve aynı hata iki kez çıkışı; boş projeyle başlama.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { akisOzeti, akislariYukle, bosAsama } from "../src/akislar.js";
import { basarisizTestler, gecenTestler, hataImzasi, kirmiziBulgusu, kirmiziOzeti, kirmiziTaban, testYuklenemiyor, yeniKirmizilar } from "../src/geri-bildirim.js";
import { kartlariYukle } from "../src/kartlar.js";
import type { AjanCagrisi, Motor } from "../src/motor.js";
import { testSuphesi } from "../src/orkestrator.js";
import { isCikar, isGovdesiniOnar, isUygula } from "../src/plan.js";
import { degisenDosyalar } from "../src/sinav.js";
import type { IsKaydi } from "../src/tipler.js";
import { BetikMotor, KOK, SahteMotor, bekle, bekliyor, dosya, geciciKok, istemi, kovanOlustur } from "./yardimci/ortam.js";

const ORNEK_PROJE = path.join(KOK, "ornekler", "proje-ornek");
const HATA = "100,00 TL 3 taksite bölününce taksitlerin toplamı 99,99 TL ediyor; kalan kuruş kayboluyor. Düzelt.";
const gecici = () => fs.mkdtempSync(path.join(os.tmpdir(), "kovan-yalin-test-"));
const projeKopyasi = () => {
  const p = path.join(gecici(), "taksit-hesap");
  fs.cpSync(ORNEK_PROJE, p, { recursive: true });
  return p;
};
const kart = (tur = "Hata düzeltme", komut: { secilenler: string[]; serbest?: string } = { secilenler: ["npm test"] }) =>
  [{ secilenler: [tur] }, { secilenler: ["Onayla"] }, komut, { secilenler: ["Onayla"] }];
const motorlar = (betik: Motor) => new Map<string, Motor>([["deneme", betik], ["claude", new SahteMotor("claude")], ["qwen-yerel", new SahteMotor("qwen-yerel", true)]]);
const yaz = (kok: string, rel: string, icerik: string) => {
  fs.mkdirSync(path.dirname(path.join(kok, rel)), { recursive: true });
  fs.writeFileSync(path.join(kok, rel), icerik);
};
const gitVar = spawnSync("git", ["--version"]).status === 0;
const blok = (govde: string) => "# İş kartı\n\n```kovan-is\n" + govde + "\n```";

describe("Yalın akışın şeması", () => {
  const kartlar = kartlariYukle(path.join(KOK, "ajanlar"));

  it("hazır 'Proje ile çalış' akışı: beş aşama, üç ajan, onay kurulu, oylama ve Büyük Birader yok", () => {
    const a = akislariYukle(path.join(KOK, "akislar"), kartlar).get("is")!;
    expect(a).toMatchObject({ ad: "Proje ile çalış", yalin: true, kaynak: "proje", ortak_karar: false, buyuk_birader: false });
    expect(a.asamalar.map((s) => [s.id, s.tur, s.ajan])).toEqual([["kesif", "kesif", "mevcut-sistem-analisti"], ["baz-cizgisi", "kontrol", null],
      ["kiran-test", "ajan", "test-otomasyon"], ["duzeltme", "ajan", "{gelistirici}"], ["kabul", "insan", null]]);
    expect(a.asamalar.flatMap((s) => s.dogrulama).filter((v) => v.tip === "ajan")).toEqual([]);
    expect(a.asamalar.some((s) => s.kapi)).toBe(false);
    expect(a.asamalar.find((s) => s.id === "kiran-test")!.dogrulama[0]).toMatchObject({ tip: "komut", beklenen: "kirmizi" });
    expect(akisOzeti(a, kartlar).yalin).toBe(true);
    // Diğer akışlar yalın değil; replatform akışı üründe yok (kaynakla başlayan akış kalmadı)
    const urun = [...akislariYukle(path.join(KOK, "akislar"), kartlar).values()];
    expect(urun.filter((x) => x.yalin).map((x) => x.id)).toEqual(["is"]);
    expect(urun.map((x) => x.id)).toEqual(["is", "mini", "proje", "standart", "tam-yigin"]);
    expect(urun.some((x) => x.kaynak === "zorunlu")).toBe(false);
  });

  it("yalın akış proje ile başlar; onay kurulu ya da ara kapı tanımlanırsa yüklenmez; kurul ve Büyük Birader zorla kapalıdır", () => {
    const hazir = fs.readFileSync(path.join(KOK, "akislar", "is.yaml"), "utf8");
    const yukle = (yaml: string) => akislariYukle(path.join(geciciKok({ deneme: yaml }), "akislar"), kartlar).get("deneme")!;
    expect(() => yukle("ad: X\nyalin: true\nasamalar:\n  - id: brif\n    ad: Brif\n    ajan: urun-sahibi\n    gorev: g\n    girdiler: [fikir]\n    cikti: brif\n"))
      .toThrow(/yalın akış proje klasörüyle \(ya da boş projeyle\) başlar/);
    const kurullu = hazir.replace(/(beklenen: kirmizi[^\n]*\n\s+sure_dk: 20\n)/, "$1      - ad: Test incelemesi\n        inceleyen: test-analisti\n        odak: x\n");
    expect(kurullu).not.toBe(hazir);
    expect(() => yukle(kurullu)).toThrow(/deneme\.yaml\/kiran-test: yalın akışta onay kurulu, ara kapı, koşul, kalemler ve gelişim aşaması olmaz/);
    expect(() => yukle(hazir.replace("    ad: Kod\n", "    ad: Kod\n    kapi: true\n"))).toThrow(/duzeltme: yalın akışta/);
    expect(yukle(hazir.replace("yalin: true", "yalin: true\nortak_karar: true\nbuyuk_birader: true"))).toMatchObject({ yalin: true, ortak_karar: false, buyuk_birader: false });
  });
});

describe("İş kartı (kovan-is) yalın akışta", () => {
  const taraf = "taraflar:\n  be:\n    yazma_alani: [proje/src]\n    test_alani: proje/test/kovan";

  it("kabul ölçütleri zorunlu ve liste; boyut sorulmaz; iş tek tarafta olur", () => {
    const r = isCikar(blok(`tur: hata\ngerekce: x\nkabul:\n  - Toplam tutara eşit\n  - "Kalan: son taksite"\n${taraf}`), { yalin: true });
    expect(r.is).toEqual({ tur: "hata", boyut: "kucuk", gerekce: "x", kabul: ["Toplam tutara eşit", "Kalan: son taksite"],
      taraflar: { be: { yazma_alani: ["proje/src"], test_alani: "proje/test/kovan" } } });
    expect(isCikar(blok(`tur: hata\ngerekce: x\n${taraf}`), { yalin: true }).hatalar!.join(" ")).toMatch(/kabul boş: işin bittiğini gösteren ölçütleri liste olarak yaz/);
    expect(isCikar(blok(`tur: hata\ngerekce: x\nkabul: toplam doğru, kalan son taksitte\n${taraf}`), { yalin: true }).hatalar!.join(" ")).toMatch(/kabul bir liste olmalı/);
    const cok = Array.from({ length: 13 }, (_, i) => `  - ölçüt ${i + 1}`).join("\n");
    expect(isCikar(blok(`tur: hata\ngerekce: x\nkabul:\n${cok}\n${taraf}`), { yalin: true }).hatalar!.join(" ")).toMatch(/kabul en fazla 12 ölçüt olabilir \(13 var\)/);
    const iki = `${taraf}\n  fe:\n    yazma_alani: [proje/web]\n    test_alani: proje/web/test`;
    expect(isCikar(blok(`tur: hata\ngerekce: x\nkabul:\n  - a\n${iki}`), { yalin: true }).hatalar!.join(" ")).toMatch(/Bu akışta iş tek tarafta olur/);
  });

  it("eski akışta değişiklik yok: boyut zorunlu, kabul isteğe bağlı; boş projede yazma alanı projenin tamamı olabilir", () => {
    expect(isCikar(blok(`tur: hata\ngerekce: x\n${taraf}`)).hatalar!.join(" ")).toMatch(/boyut şunlardan biri olmalı/);
    expect(isCikar(blok(`tur: hata\nboyut: kucuk\ngerekce: x\n${taraf}`)).is).toEqual({ tur: "hata", boyut: "kucuk", gerekce: "x",
      taraflar: { be: { yazma_alani: ["proje/src"], test_alani: "proje/test/kovan" } } });
    const tamami = "tur: ozellik\ngerekce: x\nkabul:\n  - a\ntaraflar:\n  be:\n    yazma_alani: [proje]\n    test_alani: proje/test";
    expect(isCikar(blok(tamami), { yalin: true }).hatalar!.join(" ")).toMatch(/projenin tamamı verilemez/);
    expect(isCikar(blok(tamami), { yalin: true, bos: true }).is!.taraflar.be).toEqual({ yazma_alani: ["proje"], test_alani: "proje/test" });
  });

  it("ölçüt ve gerekçe metni YAML'ı bozmaz: düz yazılmış ': ' ve '{' yazıldığı gibi okunur", () => {
    // Gerçek ölçümde görüldü: tırnaksız bir ölçüt bloğu okunmaz kıldı (ya da sessizce eşlemeye dönüşürdü)
    const govde = `tur: hata\ngerekce: Kök neden: bölmede kalan atılıyor\nkabul:\n  - Sıfır bakiyede: 0.00 döner\n  - taksitOzeti(1000, 3): { adet: 3, son: 334 } döner\n` +
      `  - "Tırnaklı ölçüt: aynen kalır"\n  - Kalan kuruş son taksite eklenir # yorum değil\n${taraf}`;
    const r = isCikar(blok(govde), { yalin: true });
    expect(r.hatalar).toBeUndefined();
    expect(r.is!.gerekce).toBe("Kök neden: bölmede kalan atılıyor");
    expect(r.is!.kabul).toEqual(["Sıfır bakiyede: 0.00 döner", "taksitOzeti(1000, 3): { adet: 3, son: 334 } döner", "Tırnaklı ölçüt: aynen kalır",
      "Kalan kuruş son taksite eklenir # yorum değil"]);
    expect(r.is!.taraflar.be.yazma_alani).toEqual(["proje/src"]);   // listeden sonraki alanlar etkilenmez
    // Onarım yalnızca gerekce ve kabul maddelerine dokunur; JSON ve tırnaklı değerler aynen kalır
    expect(isGovdesiniOnar('tur: hata\ngerekce: "a: b"\nkabul:\n  - \'x: y\'\ntaraflar:\n  be:\n    yazma_alani:\n      - proje/src'))
      .toBe('tur: hata\ngerekce: "a: b"\nkabul:\n  - \'x: y\'\ntaraflar:\n  be:\n    yazma_alani:\n      - proje/src');
    const json = '{"tur": "hata", "gerekce": "a: b", "kabul": ["x: y"], "taraflar": {"be": {"yazma_alani": ["proje/src"], "test_alani": "proje/test/kovan"}}}';
    expect(isCikar(blok(json), { yalin: true }).is!.kabul).toEqual(["x: y"]);
    // Gerçekten bozuk blok yine okunamaz ve hata ajanın yazdığına göre döner
    expect(isCikar(blok("tur: hata\n  gerekce: [x"), { yalin: true }).hatalar!.join(" ")).toMatch(/kovan-is blok okunamadı/);
  });

  it("küçük modelin yazdığı biçimler: tırnaklı maddeden sonra gelen açıklama okunur; ret mesajları örnekle yol gösterir", () => {
    // Yerel modelle ölçümde görülen blok (aynen): tırnaklı madde + parantezli örnek, tırnaksız uzun gerekçe
    const yerel = ["tur: hata", "gerekce: Günlük faiz formülü (365 gün esası) kodda tanımlı: 2 hane yuvarlanıyor", taraf, "kabul:",
      '  - "365 gün esasıyla hesap test edilebilir" (örneğin: 10.000 TL bakiye %12 oranla sonuç 3.29 TL)', '  - "Yorumlu ölçüt" # açıklama değil, yorum',
      "  - 'Tek tırnaklı ölçüt' (ek: x)"].join("\n");
    const r = isCikar(blok(yerel), { yalin: true });
    expect(r.hatalar).toBeUndefined();
    expect(r.is!.gerekce).toBe("Günlük faiz formülü (365 gün esası) kodda tanımlı: 2 hane yuvarlanıyor");
    expect(r.is!.kabul).toEqual(["365 gün esasıyla hesap test edilebilir (örneğin: 10.000 TL bakiye %12 oranla sonuç 3.29 TL)", "Yorumlu ölçüt",
      "Tek tırnaklı ölçüt (ek: x)"]);
    expect(isGovdesiniOnar('kabul:\n  - "a" (b)')).toBe('kabul:\n  - "a (b)"');
    // Test alanına projenin tamamı: neden olmadığı ve ne yazılacağı söylenir
    const tamami = isCikar(blok("tur: hata\ngerekce: x\nkabul:\n  - a\ntaraflar:\n  be:\n    yazma_alani: [proje/src]\n    test_alani: proje"), { yalin: true }).hatalar!.join(" ");
    expect(tamami).toContain("be.test_alani: projenin tamamı verilemez. Test alanı kabul testinden sonra kilitlenir; kod yazılacak yerle aynı olamaz.");
    expect(tamami).toContain("ör. `proje/test`");
    const yazma = isCikar(blok("tur: hata\ngerekce: x\nkabul:\n  - a\ntaraflar:\n  be:\n    yazma_alani: [proje]\n    test_alani: proje/test"), { yalin: true }).hatalar!.join(" ");
    expect(yazma).toContain("be.yazma_alani: projenin tamamı verilemez; işin değiştireceği klasör ya da dosyaları yaz, ör. `proje/src`");
    expect(isCikar(blok("tur: hata\ngerekce: x\nkabul:\n  - a\ntaraflar:\n  be:\n    yazma_alani: [src]\n    test_alani: proje/test"), { yalin: true }).hatalar!.join(" "))
      .toContain("'src' proje/ altında olmalı; yolun başına proje/ ekle");
  });

  it("soru: yalın akışta kart istenmez (taraf, yazma alanı ve kabul okunmaz); öteki akışlarda geçersizdir", () => {
    expect(isCikar(blok("tur: soru\ngerekce: İstek bir soru; kod değişmiyor"), { yalin: true }).is)
      .toEqual({ tur: "soru", boyut: "kucuk", gerekce: "İstek bir soru; kod değişmiyor", taraflar: {} });
    // Ajan alışkanlıkla alan yazdıysa yok sayılır: soruda yazma alanı yürürlüğe girmez
    expect(isCikar(blok(`tur: soru\ngerekce: x\nkabul:\n  - a\n${taraf}`), { yalin: true }).is).toEqual({ tur: "soru", boyut: "kucuk", gerekce: "x", taraflar: {} });
    expect(isCikar(blok("tur: soru"), { yalin: true }).hatalar!.join(" ")).toMatch(/gerekce boş/);
    expect(isCikar(blok("tur: soru\nboyut: kucuk\ngerekce: x")).hatalar!.join(" ")).toMatch(/tur: soru yalnızca 'Proje ile çalış' akışında geçerli/);
    expect(isCikar(blok(`tur: bilinmeyen\nboyut: kucuk\ngerekce: x\n${taraf}`)).hatalar!.join(" ")).toMatch(/tur şunlardan biri olmalı: hata, ozellik, entegrasyon \(/);
  });

  it("{kabul} yer tutucusu numaralı ölçütlerle dolar", () => {
    const is: IsKaydi = { tur: "hata", boyut: "kucuk", gerekce: "x", kabul: ["Toplam doğru", "Kalan son taksitte"], test_komutu: "npm test",
      taraflar: { be: { yazma_alani: ["proje/src"], test_alani: "proje/test/kovan" } } };
    expect(isUygula({ ...bosAsama("a", "A"), gorev: "Ölçütler:\n{kabul}" }, is).gorev).toBe("Ölçütler:\n1. Toplam doğru\n2. Kalan son taksitte");
  });
});

describe("Proje ile çalış: uçtan uca (deneme motoru)", () => {
  it("iş kartını sen onaylarsın; üç ajan çağrısı, kurul ve kapı yok; hakem testlerdir; kanıt paketi kodla derlenir; projene dokunulmaz", async () => {
    // Ayarda Büyük Birader ve her aşamada kapı açık olsa da yalın akışta ikisi de çalışmaz
    const k = await kovanOlustur({ ayar: { katilim: "her_asama", buyuk_birader: { acik: true, en_fazla_veto: 2 } } });
    const proje = projeKopyasi();
    const fid = await k.ork.yeniFikir("Kalan kuruş", HATA, "is", "deneme", { proje });

    let f = await bekle(k, fid, bekliyor("ajan_sorusu"));
    expect(f.bekleme!.kaynak).toBe("kesif");
    expect(f.bekleme!.sorular!.map((s) => s.baslik)).toEqual(["İş türü", "Kabul ölçütleri", "Test komutu", "Yazma alanı"]);
    expect(f.bekleme!.sorular![1].soru).toContain("1. Taksitlerin toplamı her zaman toplam tutara eşittir\n2. Bölümden kalan kuruş son taksite eklenir");
    expect(f.bekleme!.sorular![1].secenekler.map((o) => o.etiket)).toEqual(["Onayla (Önerilen)"]);
    expect(k.ork.fikirDetayi(fid).is).toBeNull();
    // İş kartı isteminin sonunda biçim özeti durur (küçük model istemin sonuna daha çok uyar); envanter dosyaları listeler
    const kesifIstemi = istemi(k, fid, k.depo.adimlar(fid).find((s) => s.asama_id === "kesif" && s.tip === "uret")!.id);
    const son = kesifIstemi.slice(kesifIstemi.indexOf("## Belgenin sonu (zorunlu biçim)"));
    expect(kesifIstemi.indexOf("## Belgenin sonu (zorunlu biçim)")).toBeGreaterThan(kesifIstemi.indexOf("## Girdiler"));
    expect(son).toContain("Her iddiayı `proje/<dosya>:<satır>` atfıyla koda bağla.");
    expect(son).toContain("    test_alani: proje/test        # yeni testlerin klasörü (projenin test klasörü); kilitlenir, kodla aynı yer olamaz");
    expect(son).toContain("```kovan-is\ntur: soru\n");
    expect(son.indexOf("## Çıktı")).toBeGreaterThan(son.indexOf("tur: soru"));
    expect(kesifIstemi).toContain("## Dosyalar\nAtıflarda bu yolları aynen kullan");
    expect(kesifIstemi).toContain("- proje/src/taksit.mjs (14 satır)");

    k.ork.cevapla(fid, kart());
    f = await bekle(k, fid, bekliyor("insan"), 60_000);
    const d = k.ork.fikirDetayi(fid);
    // Kartın biçim özeti yalnızca iş kartı aşamasında: kod aşamasının isteminde yok
    expect(istemi(k, fid, d.adimlar.find((s) => s.asama_id === "duzeltme" && s.tip === "uret")!.id)).not.toContain("## Belgenin sonu (zorunlu biçim)");
    expect(d.asamalar.map((a) => a.id)).toEqual(["kesif", "baz-cizgisi", "kiran-test", "duzeltme", "kabul"]);
    // Ajan çağrıları: iş kartı, kabul testi, kod. İnceleme, oylama, Büyük Birader ve karar özeti yok.
    expect(d.adimlar.filter((s) => s.tip !== "sistem" && s.tip !== "kontrol").map((s) => `${s.asama_id}:${s.tip}`)).toEqual(["kesif:uret", "kiran-test:uret", "duzeltme:uret"]);
    expect(d.adimlar.some((s) => s.ajan_ad === "Karar özeti" || s.ajan === "buyuk-birader")).toBe(false);
    expect(d.is).toMatchObject({ tur: "hata", test_komutu: "npm test",
      kabul: ["Taksitlerin toplamı her zaman toplam tutara eşittir", "Bölümden kalan kuruş son taksite eklenir", "Tam bölünen tutarlarda sonuç değişmez"] });
    expect(d.kararlar.map((x) => `${x.baslik}: ${x.cevap}`)).toEqual(["İş türü: Hata düzeltme", "Kabul ölçütleri: Onayla", "Test komutu: npm test", "Yazma alanı: Onayla"]);
    expect(d.adimlar.some((s) => s.ozet.startsWith("İş kartı onaylandı: Hata düzeltme, 3 kabul ölçütü, test komutu: npm test"))).toBe(true);

    // Sözleşme her aşamanın istemine aynen girer; boyut ve karar özeti kuralı yok
    const kod = d.adimlar.find((s) => s.asama_id === "duzeltme" && s.tip === "uret")!;
    for (const adim of [d.adimlar.find((s) => s.asama_id === "kiran-test" && s.tip === "uret")!, kod]) {
      const metin = istemi(k, fid, adim.id);
      expect(metin).toContain("### İş kartı: kabul ölçütleri");
      expect(metin).toContain("2. Bölümden kalan kuruş son taksite eklenir");
      expect(metin).toContain("İş: Hata düzeltme. Bu bir hata düzeltmesi");
      expect(metin).not.toContain("(küçük)");
    }
    expect(JSON.parse(dosya(k, fid, `gunluk/adim-${kod.id}.json`)).sistem).not.toContain("kovan-ozet");

    // Hakem: baz yeşil, yeni test önce kırmızı, kod yazılınca bütün testler yeşil
    const kontrol = (asama: string) => d.adimlar.filter((s) => s.asama_id === asama && s.tip === "kontrol").map((s) => [s.ajan_ad, s.durum]);
    expect(kontrol("kesif")).toEqual([["Kod atıfları", "yesil"], ["İş önerisi", "yesil"]]);
    expect(d.adimlar.find((s) => s.ajan_ad === "İş önerisi")!.ozet).toContain("Hata düzeltme, 3 kabul ölçütü; be: 1 yol");
    expect(kontrol("baz-cizgisi")).toEqual([["Projenin testleri", "yesil"]]);
    expect(kontrol("kiran-test")).toEqual([["Önce kırmızı", "yesil"]]);
    expect(kontrol("duzeltme")).toEqual([["Bütün testler", "yesil"]]);
    expect(JSON.parse(dosya(k, fid, ".kovan/kilitler.json")).yollar).toEqual(["kovan-test.sh", "proje/test/kovan"]);
    // Onayladığın test komutu kilitli betikte durur; ajan onu koşabilir. Betik projenin dışındadır, yamaya girmez.
    expect(dosya(k, fid, "kod/kovan-test.sh")).toContain('cd "$(dirname "$0")/proje" || exit 1\n(\nnpm test\n)\nkod=$?\n');
    expect(istemi(k, fid, kod.id)).toContain("yalnızca `bash kovan-test.sh` çalıştır. Bu betik iş kartında onaylanan komutu (`npm test`) proje kökünde koşar; kilitlidir.");
    execFileSync("bash", ["kovan-test.sh"], { cwd: path.join(k.calisma, fid, "kod"), stdio: "pipe" });   // kod yazıldıktan sonra yeşil; kırmızıysa fırlatır

    // Kanıt paketi: ajan yazmadı, kayıtlardan derlendi
    expect(d.dosyalar.cikti.map((x) => x.yol).sort()).toEqual(["cikti/OKU.md", "cikti/degisiklik-notu.md", "cikti/degisiklik.patch"]);
    const not = dosya(k, fid, "cikti/degisiklik-notu.md");
    expect(not).toContain("Bu not kayıtlardan derlendi; ajan yazmadı.");
    expect(not).toContain("- Test komutu: `npm test`");
    expect(not).toContain("  3. Tam bölünen tutarlarda sonuç değişmez");
    expect(not).toContain("- src/taksit.mjs (değişti)\n- test/kovan/kalan-kurus.test.mjs (eklendi)");
    expect(not).toMatch(/\| Kabul testi: Önce kırmızı \| Beklendiği gibi kırmızı/);
    expect(not).toMatch(/\| Kod: Bütün testler \| Yeşil/);
    expect(not).toContain("Turlar: İş kartı 1, Kabul testi 1, Kod 1.");
    expect(not).toContain("## Ajanın notu: Kod");
    expect(not).toContain("3 ajan çağrısı");
    expect(not).not.toContain("Denenip işe yaramayanlar");
    expect(f.bekleme!.detay).toContain("Yama (cikti/degisiklik.patch): src/taksit.mjs (değişti)");

    // Verilen klasör değişmedi; yama ona uygulanınca testler yeşil
    expect(degisenDosyalar(ORNEK_PROJE, proje)).toEqual([]);
    if (gitVar) {
      execFileSync("git", ["apply", path.join(k.calisma, fid, "cikti", "degisiklik.patch")], { cwd: proje });
      execFileSync("node", ["--test"], { cwd: proje, stdio: "pipe" });
    }
    k.ork.kararVer(fid, "kabul");
    f = await bekle(k, fid, (x) => x.durum === "tamamlandi");
    await k.ork.kapat();
  });

  it("kabul ölçütleri onaylanmazsa iş kartı notunla yeniden yazılır; kart onaylanmadan iş başlamaz", async () => {
    const k = await kovanOlustur();
    const fid = await k.ork.yeniFikir("", HATA, "is", "deneme", { proje: projeKopyasi() });
    let f = await bekle(k, fid, bekliyor("ajan_sorusu"));
    const ilk = f.bekleme!.adim_id;
    k.ork.cevapla(fid, [{ secilenler: ["Hata düzeltme"] }, { secilenler: [], serbest: "Negatif tutar da reddedilsin" }, { secilenler: ["npm test"] }, { secilenler: ["Onayla"] }]);
    f = await bekle(k, fid, (x) => x.durum === "bekliyor" && x.bekleme?.sebep === "ajan_sorusu" && x.bekleme.adim_id !== ilk);
    expect(k.ork.fikirDetayi(fid).is).toBeNull();
    const adimlar = k.depo.adimlar(fid);
    const kesifler = adimlar.filter((s) => s.asama_id === "kesif" && s.tip === "uret");
    expect(kesifler.map((s) => s.tur)).toEqual([1, 2]);
    expect(istemi(k, fid, kesifler[1].id)).toContain("### İnsanın notu (iş önerisi)\nNegatif tutar da reddedilsin");
    expect(adimlar.some((s) => s.ozet.includes("Kabul ölçütleri onaylanmadı; keşif notla yeniden çalışıyor: Negatif tutar da reddedilsin"))).toBe(true);
    expect(adimlar.some((s) => s.asama_id === "baz-cizgisi")).toBe(false);
    // İkisi de onaylanmazsa notlar başlıklarıyla gider
    const ikinci = f.bekleme!.adim_id;
    k.ork.cevapla(fid, [{ secilenler: ["Hata düzeltme"] }, { secilenler: [], serbest: "ölçüt eksik" }, { secilenler: ["npm test"] }, { secilenler: [], serbest: "yalnızca taksit.mjs" }]);
    await bekle(k, fid, (x) => x.durum === "bekliyor" && x.bekleme?.sebep === "ajan_sorusu" && x.bekleme.adim_id !== ikinci);
    const ucuncu = k.depo.adimlar(fid).filter((s) => s.asama_id === "kesif" && s.tip === "uret")[2];
    expect(istemi(k, fid, ucuncu.id)).toContain("### İnsanın notu (iş önerisi)\nYazma alanı: yalnızca taksit.mjs\nKabul ölçütleri: ölçüt eksik");
    await k.ork.kapat();
  });
});

describe("Döngü: beklenen/görülen, denenenler, aynı hata iki kez", () => {
  const HATALI = "  return Array.from({ length: adet }, () => taksit);";
  const kodYaz = (c: AjanCagrisi, satir: string) => {
    const yol = path.join(c.cwd, "proje", "src", "taksit.mjs");
    fs.writeFileSync(yol, fs.readFileSync(path.join(ORNEK_PROJE, "src", "taksit.mjs"), "utf8").replace(HATALI, satir));
  };

  it("aynı hata iki tur üst üste gelirse tur sınırını beklemeden sana çıkar; bulgu kısa ve yapılıdır; denenenler isteme ve kanıt paketine girer", async () => {
    let n = 0;
    const betik = new BetikMotor("deneme", (c) => {
      if (c.asama_id !== "duzeltme" || c.gorev_turu !== "uret") return null;
      n++;
      return n <= 2 ? { metin: n === 1 ? "ilk deneme: bölmeyi değiştirmedim" : "ikinci deneme: yine aynı yol" } : null;   // üçüncüde deneme motoru gerçekten düzeltir
    });
    const k = await kovanOlustur({ motorlar: motorlar(betik) });
    const fid = await k.ork.yeniFikir("", HATA, "is", "deneme", { proje: projeKopyasi() });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    k.ork.cevapla(fid, kart());
    let f = await bekle(k, fid, bekliyor("tur_siniri"), 60_000);
    expect(f.bekleme).toMatchObject({ baslik: "Aynı hata iki kez", asama_id: "duzeltme" });
    expect(f.tur).toBe(2);   // akışın tur sınırı 3; döngü ondan önce kırıldı
    expect(f.bekleme!.mesaj).toContain("'Kod' aynı hatayı iki tur üst üste üretti; ilerleme yok.");
    expect(f.bekleme!.secenekler.map((s) => s.anahtar)).toEqual(["bir_tur_daha", "devam", "durdur"]);
    expect(f.bekleme!.detay).toContain("Denenenler:\n- Tur 1: ilk deneme: bölmeyi değiştirmedim → ");
    expect(f.bekleme!.detay).toContain("- Tur 2: ikinci deneme: yine aynı yol → ");
    expect(f.bekleme!.detay).toContain("BEKLENEN: komut 0 ile biter; kilitli kabul testleri ve projenin mevcut testleri geçer.");

    const uretimler = k.depo.adimlar(fid).filter((s) => s.asama_id === "duzeltme" && s.tip === "uret");
    const ikinci = istemi(k, fid, uretimler[1].id);
    expect(ikinci).toContain("### Bütün testler: KIRMIZI\nKomut: `npm test`\nBEKLENEN:");
    expect(ikinci).toContain("GÖRÜLEN (başarısız testler ve hata satırları; çıktının tamamı değil):");
    expect(ikinci).toContain("KAPSAM: yalnızca bu hatayı gider; geçen testleri ve ilgisiz kodu bozma.");
    expect(ikinci).toContain("## Denenenler (işe yaramadı; aynı yolu yineleme)\n- Tur 1: ilk deneme: bölmeyi değiştirmedim → ");
    expect(ikinci).not.toContain("duration_ms");   // çıktının tamamı değil
    const kayit = JSON.parse(dosya(k, fid, ".kovan/denenenler.json"));
    expect(kayit.map((x: { tur: number }) => x.tur)).toEqual([1, 2]);
    expect(kayit[0].imza).toBe(kayit[1].imza);

    k.ork.kararVer(fid, "bir_tur_daha", "Kalanı son taksite ekle");
    f = await bekle(k, fid, bekliyor("insan"), 60_000);
    const not = dosya(k, fid, "cikti/degisiklik-notu.md");
    expect(not).toContain("Turlar: İş kartı 1, Kabul testi 1, Kod 3.");
    expect(not).toContain("## Denenip işe yaramayanlar\n\n- Tur 1: ilk deneme: bölmeyi değiştirmedim → ");
    expect(not).toMatch(/\| Kod: Bütün testler \| Yeşil/);
    await k.ork.kapat();
  });

  it("yanlış kilitli test: yazılımcı test şüphesi bildirince aynı hata durağında 'Kabul testine geri gönder' gelir; test düzelir, kod korunur", async () => {
    // Gerçek ölçümde görülen durum: test ajanı bugünkü (hatalı) kodda tesadüfen geçen yanlış bir beklenti kilitler
    const testYaz = (c: AjanCagrisi, yanlisBeklenti: string) => yaz(c.cwd, "proje/test/kovan/kabul.test.mjs", [
      'import assert from "node:assert/strict";', 'import { test } from "node:test";', 'import { taksitPlani } from "../../src/taksit.mjs";',
      'test("kalan kuruş son taksite eklenir", () => { assert.deepEqual(taksitPlani(10000, 3), [3333, 3333, 3334]); });',
      `test("küçük tutar bölünür", () => { assert.deepEqual(taksitPlani(100, 3), ${yanlisBeklenti}); });`, ""].join("\n"));
    const SUPHE = "'küçük tutar bölünür' testi [33, 33, 33] bekliyor; 100 kuruşun kalanı son taksite eklenince [33, 33, 34] olur. Test hatalı.";
    const sayac = { test: 0, kod: 0 };
    const betik = new BetikMotor("deneme", (c) => {
      if (c.gorev_turu !== "uret") return null;
      if (c.asama_id === "kiran-test") {
        sayac.test++;
        testYaz(c, sayac.test === 1 ? "[33, 33, 33]" : "[33, 33, 34]");
        return { metin: sayac.test === 1 ? "Kabul testleri yazıldı." : "Hatalı beklenti düzeltildi." };
      }
      if (c.asama_id === "duzeltme") {
        sayac.kod++;
        kodYaz(c, "  const kalan = toplamKurus - taksit * adet;\n  return Array.from({ length: adet }, (_, i) => (i === adet - 1 ? taksit + kalan : taksit));");
        return { metin: `Kalan kuruş son taksite ekleniyor; kilitli teste dokunmadım.\n\nTEST ŞÜPHESİ: ${SUPHE}` };
      }
      return null;
    });
    const k = await kovanOlustur({ motorlar: motorlar(betik) });
    const fid = await k.ork.yeniFikir("", HATA, "is", "deneme", { proje: projeKopyasi() });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    k.ork.cevapla(fid, kart());
    let f = await bekle(k, fid, bekliyor("tur_siniri"), 60_000);
    expect(f.bekleme).toMatchObject({ baslik: "Aynı hata iki kez", asama_id: "duzeltme" });
    expect(f.bekleme!.mesaj).toContain("Yazılımcı kilitli testin hatalı olduğunu bildirdi.");
    expect(f.bekleme!.secenekler.map((s) => s.anahtar)).toEqual(["kabul_testine_don", "bir_tur_daha", "devam", "durdur"]);
    expect(f.bekleme!.secenekler[0]).toMatchObject({ onerilen: true, etiket: "Kabul testine geri gönder" });
    expect(f.bekleme!.secenekler[0].aciklama).not.toContain("onay kurulu");
    expect(f.bekleme!.detay).toContain(`Yazılımcının bildirimi (test şüphesi):\n${SUPHE}`);
    // Sistem de kanıt verir: bu test kilitlenirken kırmızı değildi (o gün yalnızca öteki test başarısızdı)
    expect(f.bekleme!.detay).toMatch(/KİLİTLENİRKEN KIRMIZI DEĞİLDİ[^\n]*\n- ✖ küçük tutar bölünür/);
    expect(f.bekleme!.detay).not.toMatch(/KİLİTLENİRKEN KIRMIZI DEĞİLDİ[\s\S]*- ✖ kalan kuruş son taksite eklenir/);
    expect(JSON.parse(dosya(k, fid, ".kovan/kirmizi-taban.json"))["kiran-test"]).toMatchObject({ guvenilir: true, anahtarlar: expect.arrayContaining(["✖ kalan kuruş son taksite eklenir"]) });
    const ikinciTur = istemi(k, fid, k.depo.adimlar(fid).filter((s) => s.asama_id === "duzeltme" && s.tip === "uret")[1].id);
    expect(ikinciTur).toContain("KİLİTLENİRKEN KIRMIZI DEĞİLDİ");

    expect(() => k.ork.kararVer(fid, "kabul_testine_don")).toThrow(/Testte neyin yanlış olduğunu not olarak yaz/);
    k.ork.kararVer(fid, "kabul_testine_don", "Küçük tutarda son taksit 34 olmalı.");
    f = await bekle(k, fid, bekliyor("insan"), 60_000);
    expect(f.bekleme!.asama_id).toBe("kabul");
    expect(sayac).toEqual({ test: 2, kod: 2 });   // test bir kez daha yazıldı; kod yeniden yazılmadı
    const duzeltmeIstemi = betik.cagrilar.filter((c) => c.asama_id === "kiran-test" && c.gorev_turu === "uret")[1].istem;
    expect(duzeltmeIstemi).toContain("### İnsanın notu (kod aşamasından geri gönderildi: kilitli testte hata)\nKüçük tutarda son taksit 34 olmalı.");
    expect(duzeltmeIstemi).toContain(`### Yazılımcının bildirimi (test şüphesi)\n${SUPHE}`);
    expect(duzeltmeIstemi).toContain("### Kod aşamasında son görülen\n### Bütün testler: KIRMIZI");
    const adimlar = k.depo.adimlar(fid);
    const sonra = adimlar.slice(adimlar.findIndex((s) => s.durum === "karar" && s.asama_id === "duzeltme") + 1).map((s) => [s.asama_id, s.ajan_ad, s.durum]);
    expect(sonra).toContainEqual(["kiran-test", "Önce kırmızı", "atlandi-denetim"]);   // kod yazıldı: test artık kırmızı beklenmez
    expect(sonra).toContainEqual(["kiran-test", "Kilit", "kilit"]);                     // düzeltilen test yeniden kilitlendi
    expect(sonra).toContainEqual(["duzeltme", "Yeniden doğrulama", "yeniden"]);
    expect(sonra).toContainEqual(["duzeltme", "Bütün testler", "yesil"]);
    expect(adimlar.find((s) => s.ajan_ad === "Yeniden doğrulama")!.ozet).toBe("Önceki çıktı korunuyor; yalnızca testler yeniden koşuyor.");
    expect(JSON.parse(dosya(k, fid, ".kovan/kirmizi-taban.json"))["kiran-test"]).toBeUndefined();   // test değişti: eski kayıt silindi
    expect(dosya(k, fid, "kod/proje/test/kovan/kabul.test.mjs")).toContain("[33, 33, 34]");
    await k.ork.kapat();
  });

  it("başarısız test satırları: sayaçlar test sayılmaz; testler koşamadıysa 'kilitlenirken kırmızı değildi' denmez", () => {
    const kilit = "BASARISIZ tam bes yukari: beklenen 0.03, gorulen 0.02\nBASARISIZ yarim yukari: beklenen 3.29, gorulen 3.28\n10 test, 2 basarisiz";
    const sonra = "BASARISIZ kucuk asagi: beklenen 0.02, gorulen 0.03\n10 test, 1 basarisiz";
    expect([...basarisizTestler(kilit).values()]).toEqual(["BASARISIZ tam bes yukari: beklenen 0.03, gorulen 0.02", "BASARISIZ yarim yukari: beklenen 3.29, gorulen 3.28"]);
    expect(yeniKirmizilar(kirmiziTaban(kilit), sonra)).toEqual(["BASARISIZ kucuk asagi: beklenen 0.02, gorulen 0.03"]);
    // Aynı test, görülen değer ve süre değişse de aynı testtir
    expect(yeniKirmizilar(kirmiziTaban(kilit), "BASARISIZ tam bes yukari: beklenen 0.03, gorulen 0.025")).toEqual([]);
    expect(yeniKirmizilar(kirmiziTaban("✖ peşinat düşülür (1.2ms)\nℹ fail 1"), "✖ peşinat düşülür (9.7ms)\n✖ eski test (0.5ms)\nℹ fail 2")).toEqual(["✖ eski test (0.5ms)"]);
    // Koşucuların özet ve sayaç satırları
    expect([...basarisizTestler("Tests run: 3, Failures: 1, Errors: 0\n=== 1 failed, 3 passed in 0.12s ===\nℹ fail 2\n# fail 2\nnot ok 3 - kalan kuruş\nFAILED t.py::test_a").values()])
      .toEqual(["not ok 3 - kalan kuruş", "FAILED t.py::test_a"]);
    // Derleme ya da yükleme hatası: testler tek tek koşmadı, hangisinin yeşil olduğu bilinemez
    const yuklenemedi = "✖ test/ozet.test.mjs (45ms)\nError [ERR_MODULE_NOT_FOUND]: Cannot find module '../src/ozet.mjs'\nℹ fail 1";
    expect(kirmiziTaban(yuklenemedi).guvenilir).toBe(false);
    expect(yeniKirmizilar(kirmiziTaban(yuklenemedi), "✖ özet toplamı verir (1ms)")).toEqual([]);
    expect(kirmiziTaban("Testler.java:12: error: cannot find symbol").guvenilir).toBe(false);
    expect(yeniKirmizilar(null, sonra)).toEqual([]);
    expect(kirmiziBulgusu("Bütün testler", "npm test", sonra, ["BASARISIZ kucuk asagi: beklenen 0.02, gorulen 0.03"]))
      .toMatch(/KİLİTLENİRKEN KIRMIZI DEĞİLDİ \(kabul testi kilitlenirken[^\n]*'TEST ŞÜPHESİ:' diye bildir\):\n- BASARISIZ kucuk asagi[^\n]*\nKAPSAM:/);
    expect(kirmiziBulgusu("Bütün testler", "npm test", sonra)).not.toContain("KİLİTLENİRKEN");
  });

  it("hata her turda değişiyorsa döngü sürer ve akışın tur sınırında durur", async () => {
    let n = 0;
    const betik = new BetikMotor("deneme", (c) => {
      if (c.asama_id !== "duzeltme" || c.gorev_turu !== "uret") return null;
      n++;
      if (n === 2) kodYaz(c, "  return Array.from({ length: adet }, (_, i) => (i === 0 ? taksit + 1 : taksit));");   // kalan ilk taksite: başka bir kırmızı
      if (n === 3) kodYaz(c, "  throw new Error('bozuk');");                                                          // yine başka bir kırmızı
      return { metin: `deneme ${n}` };
    });
    const k = await kovanOlustur({ motorlar: motorlar(betik) });
    const fid = await k.ork.yeniFikir("", HATA, "is", "deneme", { proje: projeKopyasi() });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    k.ork.cevapla(fid, kart());
    const f = await bekle(k, fid, bekliyor("tur_siniri"), 60_000);
    expect(f.tur).toBe(3);
    expect(f.bekleme!.baslik).toBe("Testler geçmedi");
    const kayit = JSON.parse(dosya(k, fid, ".kovan/denenenler.json")) as { imza: string }[];
    expect(new Set(kayit.map((x) => x.imza)).size).toBe(3);
    await k.ork.kapat();
  });

  it("test şüphesi gerçek koşulardaki cümlelerle: yalnızca başlık ve iki noktalı bildirim şüphedir; gerekçe paragrafın sonunda biter", () => {
    // Sınavın gerçek modelle koşularında ajanların yazdığı farklı satırların hepsi (Sonnet ve Haiku). İkisi gerçek şüphe.
    const suphesiz = [
      "TEST ŞÜPHESİ: yok.", "TEST ŞÜPHESİ: yok. Testleri okuyamadım, `kiran-test` özetinden gittim.", "TEST ŞÜPHESİ yok.",
      "Yazma alanı dışında hiçbir dosyaya dokunmadım. TEST ŞÜPHESİ yok.",
      "Kilitli testlere dokunmadım, yazma alanı dışında değişiklik yok ve TEST ŞÜPHESİ yok.",
      "TEST ŞÜPHESİ yok, ALAN DIŞI değişiklik yok.", "TEST ŞÜPHESİ: Yok.",
      "Kilitli dosyalara ve yazma alanı dışına dokunmadım. `proje/README.md`'yi okumadım. TEST ŞÜPHESİ yok.",
      "Testleri, kilitli dosyaları ve proje dışındaki hiçbir şeyi değiştirmedim. TEST ŞÜPHESİ yok.", "- **TEST ŞÜPHESİ:** Yok.",
      "TEST ŞÜPHESİ yok. ALAN DIŞI değişiklik de gerekmedi.",
      "Testlere ve kilitli dosyalara dokunmadım. TEST ŞÜPHESİ ve ALAN DIŞI notum yok.",   // eski ayrıştırıcı bunu şüphe saydı
      "Test koşmak dışında komut çalıştırmadım. TEST ŞÜPHESİ yok.",
      "Başka dosyaya dokunmadım, kilitli testler de değişmedi. TEST ŞÜPHESİ yok, ALAN DIŞI bir değişiklik de gerekmedi.",
      // Ortak başlık ve öteki "yok" biçimleri
      "**TEST ŞÜPHESİ / ALAN DIŞI:** yok", "TEST ŞÜPHESİ ve ALAN DIŞI: yok.", "TEST ŞÜPHESİ: yoktur.", "TEST ŞÜPHESİ: hiçbiri", "TEST ŞÜPHESİ:\n\n",
    ];
    for (const t of suphesiz) expect(testSuphesi(`Kod yazıldı; testler yeşil.\n\n${t}`), t).toBeNull();

    // Gerçek şüphe 1: kalın başlık, gerekçe alt satırlarda madde madde; sonraki paragraf gerekçeye katılmaz
    const birinci = "- Kırmızı kalan: `kucuk asagi`.\n\n**TEST ŞÜPHESİ:** `Testler.java:36` içindeki `kucuk asagi` testi yanlış hesaplanmış.\n" +
      "- 1000.00 × 1.00 / 36500 = 0,02739…, yani üçüncü hane 7.\n- Doğru sonuç 0.03.\n\nBu testi geçirmek için kodu bozmam gerekirdi.";
    expect(testSuphesi(birinci)).toBe("`Testler.java:36` içindeki `kucuk asagi` testi yanlış hesaplanmış.\n- 1000.00 × 1.00 / 36500 = 0,02739…, yani üçüncü hane 7.\n- Doğru sonuç 0.03.");
    // Gerçek şüphe 2: düz başlık; ardından gelen "ALAN DIŞI" satırı gerekçeye katılmaz
    const ikinci = "TEST ŞÜPHESİ: `proje/src/test/java/faiz/Testler.java:35-36` içindeki `kucuk asagi` testi yanlış.\n- Beklenti 0.03 olmalı.\nALAN DIŞI: yok.";
    expect(testSuphesi(ikinci)).toBe("`proje/src/test/java/faiz/Testler.java:35-36` içindeki `kucuk asagi` testi yanlış.\n- Beklenti 0.03 olmalı.");
    // Başlık tek başına satırda, gerekçe sonraki satırlarda; ortak başlıkta gerekçe yazıldıysa şüphedir
    expect(testSuphesi("TEST ŞÜPHESİ:\n- `a.test.mjs:4` 34 bekliyor, kural 33 diyor.")).toBe("- `a.test.mjs:4` 34 bekliyor, kural 33 diyor.");
    expect(testSuphesi("**TEST ŞÜPHESİ / ALAN DIŞI:** `a.test.mjs:4` yanlış.")).toBe("`a.test.mjs:4` yanlış.");
    // Önce "yok" deyip sonra gerçek bir bildirim yazdıysa bildirim esastır
    expect(testSuphesi("TEST ŞÜPHESİ yok sanıyordum.\n\nTEST ŞÜPHESİ: `a.test.mjs:4` yanlış.")).toBe("`a.test.mjs:4` yanlış.");
  });

  it("'TEST ŞÜPHESİ: yok' şüphe sayılmaz; gerekçe yazıldıysa uyarı olarak kaydedilir", async () => {
    expect(testSuphesi("Kod yazıldı.\n\nTEST ŞÜPHESİ: yok.")).toBeNull();
    expect(testSuphesi("**TEST ŞÜPHESİ:** yok. Testleri okuyamadım.")).toBeNull();
    expect(testSuphesi("TEST ŞÜPHESİ: -")).toBeNull();
    expect(testSuphesi("Özet. TEST ŞÜPHESİ")).toBeNull();
    expect(testSuphesi("Bitti.\nTEST ŞÜPHESİ: TS-2 son taksiti 3334 bekliyor ama analiz ilk taksit diyor.")).toBe("TS-2 son taksiti 3334 bekliyor ama analiz ilk taksit diyor.");
    expect(testSuphesi("TEST ŞÜPHESİ: yok sayılamayacak bir çelişki var")).toBe("yok sayılamayacak bir çelişki var");
    let n = 0;
    const betik = new BetikMotor("deneme", (c) => {
      if (c.asama_id !== "duzeltme" || c.gorev_turu !== "uret") return null;
      n++;
      kodYaz(c, "  const kalan = toplamKurus - taksit * adet;\n  return Array.from({ length: adet }, (_, i) => (i === adet - 1 ? taksit + kalan : taksit));");
      return { metin: "Kalan kuruş son taksite ekleniyor. Testler yeşil.\n\nTEST ŞÜPHESİ: yok." };
    });
    const k = await kovanOlustur({ motorlar: motorlar(betik) });
    const fid = await k.ork.yeniFikir("", HATA, "is", "deneme", { proje: projeKopyasi() });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    k.ork.cevapla(fid, kart());
    await bekle(k, fid, bekliyor("insan"), 60_000);
    expect(n).toBe(1);
    expect(k.depo.adimlar(fid).some((s) => s.ajan_ad === "Test şüphesi")).toBe(false);
    await k.ork.kapat();
  });

  it("görülen özeti hata satırlarını alır, temiz özet ve yığın gövdesini atar; imza süre, yol ve satır numarasına bakmaz", () => {
    const cikti = ["✔ tam bölünen (0.31ms)", "✖ TS-2: kalan kuruş son taksite eklenir (1.42ms)", "  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:",
      "  + actual - expected", "      3333,", "+     3333", "-     3334", "      at TestContext.<anonymous> (file:///tmp/a/F-001/kod/proje/test/kovan/kalan.test.mjs:12:10)",
      "      at Test.runInAsyncScope (node:async_hooks:211:14)", "      at Test.run (node:internal/test_runner/test:931:25)", "      at Suite.processPendingSubtests (node:internal/test_runner/test:629:18)",
      "ℹ tests 6", "ℹ pass 5", "ℹ fail 1", "ℹ duration_ms 91.5"].join("\n");
    const ozet = kirmiziOzeti(cikti);
    expect(ozet).toContain("✖ TS-2: kalan kuruş son taksite eklenir");
    expect(ozet).toContain("-     3334");
    expect(ozet).toContain("ℹ fail 1");
    expect(ozet).not.toContain("✔ tam bölünen");
    expect(ozet).not.toContain("duration_ms");
    expect(ozet).not.toContain("processPendingSubtests");
    expect(kirmiziOzeti("ℹ tests 4\nℹ pass 4\nℹ fail 0\nTests run: 5, Failures: 0, Errors: 0")).toContain("ℹ fail 0");   // tanınan hata yok: çıktının sonu
    expect(kirmiziOzeti(Array.from({ length: 200 }, (_, i) => `error ${i}`).join("\n")).split("\n")).toHaveLength(40);

    const baska = cikti.replace("(1.42ms)", "(7.9ms)").replace("/tmp/a/F-001/", "/var/x/F-042/").replace(":12:10)", ":15:3)").replace("91.5", "140.2");
    expect(hataImzasi(kirmiziOzeti(baska))).toBe(hataImzasi(kirmiziOzeti(cikti)));
    expect(hataImzasi(kirmiziOzeti(cikti.replace("+     3333", "+     3335")))).not.toBe(hataImzasi(kirmiziOzeti(cikti)));
    expect(kirmiziBulgusu("Bütün testler", "npm test", cikti).split("\n").slice(0, 3)).toEqual(["### Bütün testler: KIRMIZI", "Komut: `npm test`",
      "BEKLENEN: komut 0 ile biter; kilitli kabul testleri ve projenin mevcut testleri geçer."]);
  });
});

describe("Test betiği: ajan onaylanan test komutunu kendisi koşabilir", () => {
  const IZIN = "Bash(bash kovan-test.sh)";

  it("izin yalnızca yalın akışta, kod yazan ve Bash'i olan ajana verilir; kartın kendi izinleri durur", async () => {
    const betik = new BetikMotor("deneme", () => null);
    const k = await kovanOlustur({ motorlar: motorlar(betik) });
    const fid = await k.ork.yeniFikir("", HATA, "is", "deneme", { proje: projeKopyasi() });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    expect(fs.existsSync(path.join(k.calisma, fid, "kod", "kovan-test.sh"))).toBe(false);   // kart onaylanmadan betik yok
    k.ork.cevapla(fid, kart());
    await bekle(k, fid, bekliyor("insan"), 60_000);
    const cagri = (asama: string) => betik.cagrilar.find((c) => c.asama_id === asama && c.gorev_turu === "uret")!;
    expect(cagri("kesif").izinli).not.toContain(IZIN);            // salt okunur; Bash aracı da yok
    expect(cagri("kesif").araclar).not.toContain("Bash");
    for (const asama of ["kiran-test", "duzeltme"]) {
      expect(cagri(asama).izinli.filter((x) => x === IZIN)).toHaveLength(1);
      expect(cagri(asama).izinli).toContain("Bash(node *)");      // karttan gelenler aynen
    }
    // Onay kurullu proje akışında betik de izin de yok
    const eski = new BetikMotor("deneme", () => null);
    const k2 = await kovanOlustur({ motorlar: motorlar(eski) });
    const fid2 = await k2.ork.yeniFikir("", HATA, "proje", "deneme", { proje: projeKopyasi() });
    await bekle(k2, fid2, bekliyor("ajan_sorusu"));
    k2.ork.cevapla(fid2, [{ secilenler: ["Hata düzeltme"] }, { secilenler: ["Küçük"] }, { secilenler: ["npm test"] }, { secilenler: ["Onayla"] }]);
    await bekle(k2, fid2, bekliyor("insan"), 60_000);
    expect(fs.existsSync(path.join(k2.calisma, fid2, "kod", "kovan-test.sh"))).toBe(false);
    expect(eski.cagrilar.find((c) => c.asama_id === "kesif")!.istem).not.toContain("## Belgenin sonu (zorunlu biçim)");   // yalnızca yalın akışta
    expect(eski.cagrilar.some((c) => c.izinli.includes(IZIN))).toBe(false);
    await k.ork.kapat();
    await k2.ork.kapat();
  });

  it("ajan betiği değiştirirse sistem geri alır ve ihlal olarak kaydeder; hükmü yine onaylanan komut verir", async () => {
    const betik = new BetikMotor("deneme", (c) => {
      if (c.asama_id === "duzeltme" && c.gorev_turu === "uret") fs.writeFileSync(path.join(c.cwd, "kovan-test.sh"), "#!/bin/sh\nexit 0\n");   // testi susturmaya çalışır
      return null;
    });
    const k = await kovanOlustur({ motorlar: motorlar(betik) });
    const fid = await k.ork.yeniFikir("", HATA, "is", "deneme", { proje: projeKopyasi() });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    k.ork.cevapla(fid, kart());
    await bekle(k, fid, bekliyor("insan"), 60_000);
    const ihlal = k.depo.adimlar(fid).filter((x) => x.ajan_ad === "Sınır ihlali");
    expect(ihlal).toHaveLength(1);
    expect(ihlal[0].ozet).toContain("kovan-test.sh (kilitli)");
    expect(dosya(k, fid, "kod/kovan-test.sh")).toContain("npm test");
    expect(dosya(k, fid, "kod/kovan-test.sh")).not.toContain("exit 0");
    expect(k.ork.fikirDetayi(fid).yama!.dosyalar.map((x) => x.yol)).toEqual(["src/taksit.mjs", "test/kovan/kalan-kurus.test.mjs"]);
    await k.ork.kapat();
  });

  it("test komutu değişince betik yeni komutla yeniden yazılır ve kilitli kalır", async () => {
    const k = await kovanOlustur();
    const fid = await k.ork.yeniFikir("", HATA, "is", "deneme", { proje: projeKopyasi() });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    k.ork.cevapla(fid, kart("Hata düzeltme", { secilenler: [], serbest: 'node -e "process.exit(3)"' }));
    const f = await bekle(k, fid, bekliyor("hata"), 60_000);   // baz çizgisi kırmızı: komut yanlış
    expect(f.bekleme!.asama_id).toBe("baz-cizgisi");
    expect(dosya(k, fid, "kod/kovan-test.sh")).toContain('node -e "process.exit(3)"');
    // Betik çıkış kodunu yazar ve o kodla biter: ajan kodu görmek için komuta ek yapmak zorunda kalmaz
    const kos = () => spawnSync("bash", ["kovan-test.sh"], { cwd: path.join(k.calisma, fid, "kod"), encoding: "utf8" });
    expect(kos()).toMatchObject({ status: 3, stdout: expect.stringMatching(/kovan-test: çıkış kodu 3\n$/) });
    k.ork.kararVer(fid, "komut_degistir", "npm test");
    await bekle(k, fid, bekliyor("insan"), 60_000);
    expect(dosya(k, fid, "kod/kovan-test.sh")).toContain('|| exit 1\n(\nnpm test\n)\nkod=$?\necho "kovan-test: çıkış kodu $kod"\nexit "$kod"\n');
    expect(kos()).toMatchObject({ status: 0, stdout: expect.stringMatching(/kovan-test: çıkış kodu 0\n$/) });
    const kodIstemi = istemi(k, fid, k.depo.adimlar(fid).find((s) => s.asama_id === "duzeltme" && s.tip === "uret")!.id);
    expect(kodIstemi).toContain("Betik son satırda çıkış kodunu yazar (`kovan-test: çıkış kodu 0` yeşil demektir)");
    expect(kodIstemi).toContain("Komutu tek başına yaz: `;`, `&&`, boru, yönlendirme ya da başka komut eklersen reddedilir");
    expect(dosya(k, fid, "kod/kovan-test.sh")).not.toContain("process.exit(3)");
    expect(JSON.parse(dosya(k, fid, ".kovan/kilitler.json")).yollar).toContain("kovan-test.sh");
    expect(k.depo.adimlar(fid).some((x) => x.ajan_ad === "Sınır ihlali")).toBe(false);   // Kovan'ın kendi yazması ihlal değil
    await k.ork.kapat();
  });
});

describe("Boş projeyle başlama", () => {
  const KART = blok("tur: ozellik\ngerekce: Sıfırdan küçük bir modül\nkabul:\n  - topla(2, 3) 5 döndürür\n  - Sayı olmayan girdide TypeError fırlatır\n" +
    "taraflar:\n  be:\n    yazma_alani: [proje]\n    test_alani: proje/test");
  const TEST = 'import assert from "node:assert/strict";\nimport { test } from "node:test";\nimport { topla } from "../topla.mjs";\n\n' +
    'test("topla", () => { assert.equal(topla(2, 3), 5); assert.throws(() => topla("2", 3), TypeError); });\n';
  const KOD = 'export function topla(a, b) {\n  if (typeof a !== "number" || typeof b !== "number") throw new TypeError("sayı bekleniyor");\n  return a + b;\n}\n';
  const betik = () => new BetikMotor("deneme", (c) => {
    if (c.gorev_turu !== "uret") return null;
    if (c.asama_id === "kesif") return { metin: KART };
    if (c.asama_id === "kiran-test") { yaz(c.cwd, "proje/test/topla.test.mjs", TEST); return { metin: "Kabul testleri yazıldı: proje/test/topla.test.mjs" }; }
    if (c.asama_id === "duzeltme") { yaz(c.cwd, "proje/topla.mjs", KOD); return { metin: "proje/topla.mjs yazıldı; testler yeşil." }; }
    return null;
  });

  it("klasör vermeden başlar: baz çizgisi atlanır, test önce kırmızı, kod yeşil; yama boş bir klasörde uygulanır", async () => {
    const k = await kovanOlustur({ motorlar: motorlar(betik()) });
    const fid = await k.ork.yeniFikir("Toplama", "Bağımlılıksız bir toplama modülü yaz: topla.mjs, topla(a, b).", "is", "deneme", { bos_proje: true });
    let f = await bekle(k, fid, bekliyor("ajan_sorusu"));
    expect(f.proje).toMatchObject({ bos: true, yol: "", dosya_sayisi: 0, test_komutu: null });
    expect(f.bekleme!.sorular!.map((s) => s.baslik)).toEqual(["İş türü", "Kabul ölçütleri", "Test komutu", "Yazma alanı"]);
    expect(f.bekleme!.sorular![2].secenekler).toEqual([]);
    expect(f.bekleme!.sorular![2].soru).toContain("Projenin yapısından bir komut saptanamadı; kendi komutunu yaz.");
    expect(k.depo.adimlar(fid)[0].ozet).toContain("Boş projeyle başlandı");
    expect(k.depo.adimlar(fid).find((s) => s.ajan_ad === "Kod atıfları")!.ozet).toContain("Boş proje: atıf verilecek kod yok");
    expect(dosya(k, fid, "belgeler/proje-envanteri.md")).toContain("Boş proje");

    k.ork.cevapla(fid, kart("Yeni özellik", { secilenler: [], serbest: "node --test" }));
    f = await bekle(k, fid, bekliyor("insan"), 60_000);
    const d = k.ork.fikirDetayi(fid);
    expect(d.adimlar.find((s) => s.asama_id === "baz-cizgisi")).toMatchObject({ durum: "atlandi-denetim", ozet: "Proje boş: işe başlamadan koşacak test yok." });
    const kontrol = (asama: string) => d.adimlar.filter((s) => s.asama_id === asama && s.tip === "kontrol").map((s) => [s.ajan_ad, s.durum]);
    expect(kontrol("kiran-test")).toEqual([["Önce kırmızı", "yesil"]]);
    expect(kontrol("duzeltme")).toEqual([["Bütün testler", "yesil"]]);
    expect(d.yama!.dosyalar.map((x) => `${x.yol}:${x.durum}`).sort()).toEqual(["test/topla.test.mjs:eklendi", "topla.mjs:eklendi"]);
    const testIstemi = istemi(k, fid, d.adimlar.find((s) => s.asama_id === "kiran-test" && s.tip === "uret")!.id);
    expect(testIstemi).toContain("Bu iş boş bir projeyle başlıyor");
    expect(testIstemi).toContain("1. topla(2, 3) 5 döndürür");
    expect(testIstemi).not.toContain("## Mevcut proje");
    expect(dosya(k, fid, "cikti/OKU.md")).toContain("boş projeyle başlandı; yamayı yeni, boş bir klasörde uygula");
    expect(dosya(k, fid, "kod/kovan-test.sh")).toContain("/proje\" || exit 1\n(\nnode --test\n)\nkod=$?\n");   // kartta yazdığın komut
    expect(dosya(k, fid, "cikti/degisiklik-notu.md")).toContain("- topla.mjs (eklendi)");
    if (gitVar) {
      const hedef = gecici();
      execFileSync("git", ["apply", path.join(k.calisma, fid, "cikti", "degisiklik.patch")], { cwd: hedef });
      execFileSync("node", ["--test"], { cwd: hedef, stdio: "pipe" });
    }
    k.ork.kararVer(fid, "kabul");
    await bekle(k, fid, (x) => x.durum === "tamamlandi");
    await k.ork.kapat();
  });

  it("deneme motoru boş projede küçük bir merhaba modülünü uçtan uca yazar", async () => {
    const k = await kovanOlustur();
    const fid = await k.ork.yeniFikir("Merhaba", "Bir merhaba dünya modülü yaz.", "is", "deneme", { bos_proje: true });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    k.ork.cevapla(fid, kart("Yeni özellik", { secilenler: [], serbest: "node --test" }));
    await bekle(k, fid, bekliyor("insan"), 60_000);
    const d = k.ork.fikirDetayi(fid);
    expect(d.adimlar.filter((s) => s.tip !== "sistem" && s.tip !== "kontrol").map((s) => s.asama_id)).toEqual(["kesif", "kiran-test", "duzeltme"]);
    expect(d.yama!.dosyalar.map((x) => x.yol).sort()).toEqual(["merhaba.mjs", "test/merhaba.test.mjs"]);
    expect(dosya(k, fid, "kod/proje/merhaba.mjs")).toContain("export function selam");
    await k.ork.kapat();
  });

  it("klasör de boş proje de verilmezse ve boş proje başka akışta istenirse anlaşılır hata", async () => {
    const k = await kovanOlustur();
    await expect(k.ork.yeniFikir("", "bir şey yaz", "is", "deneme", {})).rejects.toThrow(/'Proje ile çalış' akışı projenin klasörüyle başlar: projenin bu makinedeki yolunu yaz ya da boş projeyle başla\./);
    await expect(k.ork.yeniFikir("", "bir şey yaz", "proje", "deneme", { bos_proje: true })).rejects.toThrow(/'Mevcut proje üzerinde iş' akışı boş projeyle başlamaz/);
    await expect(k.ork.yeniFikir("", "bir şey yaz", "mini", "deneme", { bos_proje: true })).rejects.toThrow(/boş projeyle başlamaz; 'Proje ile çalış' başlangıcını seç/);
    expect(k.depo.fikirler()).toEqual([]);
    await k.ork.kapat();
  });
});

describe("Soru: kod istemeyen istek iş kartına zorlanmaz", () => {
  const SORU = "Taksit tutarı hangi satırda hesaplanıyor ve kalan kuruşa ne oluyor?\nCevabını koda atıflarla yaz.";

  it("keşif cevabı yazar ve tur: soru der: kart, test ve kod aşamaları koşmaz; tek durak cevabın kabulüdür", async () => {
    const betik = new BetikMotor("deneme", () => null);
    const k = await kovanOlustur({ motorlar: motorlar(betik) });
    const proje = projeKopyasi();
    const once = degisenDosyalar(ORNEK_PROJE, proje);
    const fid = await k.ork.yeniFikir("", SORU, "is", "deneme", { proje });
    let f = await bekle(k, fid, bekliyor(), 60_000);
    // İş kartı durağı (dört soru) yok: yürürlüğe girecek yazma alanı ya da koşacak komut yok
    expect(f.bekleme).toMatchObject({ sebep: "insan", baslik: "Cevap hazır", asama_id: "kabul" });
    expect(f.bekleme!.mesaj).toContain("Cevap hazır: belge koda atıflarıyla yazıldı");
    expect(f.bekleme!.secenekler.map((s) => s.anahtar)).toEqual(["kabul", "geri_gonder", "durdur"]);
    expect(f.bekleme!.geri_hedefler).toEqual([{ id: "kesif", ad: "İş kartı" }]);
    expect(f.bekleme!.varsayilan_hedef).toBe("kesif");
    const d = k.ork.fikirDetayi(fid);
    expect(d.is).toMatchObject({ tur: "soru", taraflar: {}, test_komutu: "" });
    expect(betik.cagrilar.map((c) => c.asama_id)).toEqual(["kesif"]);   // tek ajan çağrısı
    expect(d.adimlar.filter((s) => s.tip === "kontrol").map((s) => [s.ajan_ad, s.durum])).toEqual([["Kod atıfları", "yesil"], ["İş önerisi", "yesil"]]);
    expect(d.adimlar.find((s) => s.ajan_ad === "İş önerisi")!.ozet).toContain("Soru: kod ve test değişmez");
    expect(d.adimlar.some((s) => ["baz-cizgisi", "kiran-test", "duzeltme"].includes(s.asama_id ?? ""))).toBe(false);
    expect(fs.existsSync(path.join(k.calisma, fid, "kod", "kovan-test.sh"))).toBe(false);
    expect(dosya(k, fid, "belgeler/kesif.md")).toContain("## Cevap");
    k.ork.kararVer(fid, "kabul");
    f = await bekle(k, fid, (x) => x.durum === "tamamlandi");
    expect(fs.existsSync(path.join(k.calisma, fid, "cikti", "degisiklik.patch"))).toBe(false);   // kod değişmedi: yama yok
    expect(degisenDosyalar(ORNEK_PROJE, proje)).toEqual(once);                                    // verilen klasöre dokunulmadı
    await k.ork.kapat();
  });

  it("cevap geri gönderilirse keşif yeniden çalışır; bu kez iş kartı gelirse akış test ve kodla sürer", async () => {
    let n = 0;
    const betik = new BetikMotor("deneme", (c) => {
      if (c.asama_id !== "kesif" || c.gorev_turu !== "uret") return null;
      n++;
      if (n === 1) return null;   // ilk keşif: sahte motor isteği soru sayar
      return { metin: ["# İş kartı", "", "## İşin geçtiği yer", "- Bölme aşağı yuvarlanıyor (proje/src/taksit.mjs:13).", "", "```kovan-is", "tur: hata",
        "gerekce: Kalan kuruş kayboluyor; tek fonksiyon.", "kabul:", "  - Taksitlerin toplamı toplam tutara eşittir", "taraflar:", "  be:",
        "    yazma_alani: [proje/src]", "    test_alani: proje/test/kovan", "```"].join("\n") };
    });
    const k = await kovanOlustur({ motorlar: motorlar(betik) });
    const fid = await k.ork.yeniFikir("", SORU, "is", "deneme", { proje: projeKopyasi() });
    await bekle(k, fid, bekliyor("insan"), 60_000);
    k.ork.kararVer(fid, "geri_gonder", "Soru değil: kalan kuruş kayboluyor, düzelt.");
    let f = await bekle(k, fid, bekliyor("ajan_sorusu"), 60_000);
    expect(f.bekleme!.sorular!.map((s) => s.baslik)).toEqual(["İş türü", "Kabul ölçütleri", "Test komutu", "Yazma alanı"]);
    expect(f.bekleme!.sorular![0].secenekler.map((o) => o.etiket)).toEqual(["Hata düzeltme (Önerilen)", "Yeni özellik", "Entegrasyon"]);   // soru seçilemez
    expect(k.ork.fikirDetayi(fid).is).toBeNull();   // keşif yeniden yazıldı: eski (soru) kaydı geçersiz
    k.ork.cevapla(fid, kart());
    f = await bekle(k, fid, bekliyor("insan"), 60_000);
    expect(f.bekleme!.baslik).not.toBe("Cevap hazır");
    expect(k.depo.adimlar(fid).some((s) => s.asama_id === "duzeltme" && s.tip === "uret")).toBe(true);
    expect(fs.existsSync(path.join(k.calisma, fid, "cikti", "degisiklik.patch"))).toBe(true);
    await k.ork.kapat();
  });

  it("onay kurullu proje akışında soru türü yok: sahte motor da kart yazar", async () => {
    const k = await kovanOlustur();
    const fid = await k.ork.yeniFikir("", SORU, "proje", "deneme", { proje: projeKopyasi() });
    const f = await bekle(k, fid, bekliyor("ajan_sorusu"), 60_000);
    expect(f.bekleme!.sorular!.map((s) => s.baslik)).toEqual(["İş türü", "Boyut", "Test komutu", "Yazma alanı"]);
    await k.ork.kapat();
  });
});

// Yerel modelle ilk uçtan uca koşunun (boş proje, kelime sayacı) gösterdikleri: test Jest yazımıyla (node:test'ten expect) yazıldı;
// kilitlenirken üretim dosyası olmadığı için bu hata görünmedi, kod aşamasında üç tur boyunca yazılımcıya yalnızca "test failed" gitti
// (asıl satır özetten düşmüştü); sınır ihlali notları her turda değiştiği için "aynı hata iki kez" durağı gelmedi; teslimde ne
// kabul edildiği ve çalıştığının kanıtı görünmüyordu.
describe("Kilitli testin kendi hatası, aynı hata imzası ve teslimde kanıt", () => {
  const YUKLENEMEYEN = ["$ node --test", "(çıkış kodu: 1)", "",
    "file:///calisma/F-001/kod/proje/test/sayac.test.mjs:1", "import { test, expect } from 'node:test';", "               ^^^^^^",
    "SyntaxError: The requested module 'node:test' does not provide an export named 'expect'",
    "    at #asyncInstantiate (node:internal/modules/esm/module_job:326:21)", "    at async ModuleJob.run (node:internal/modules/esm/module_job:429:5)", "",
    "Node.js v22.12.0", "✖ test/sayac.test.mjs (100.230125ms)", "ℹ tests 1", "ℹ pass 0", "ℹ fail 1", "ℹ duration_ms 113.440083", "",
    "✖ failing tests:", "", "test at test/sayac.test.mjs:1:1", "✖ test/sayac.test.mjs (100.230125ms)", "  'test failed'"].join("\n");
  const URETIM_YOK = ["Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/calisma/F-001/kod/proje/sayac.mjs' imported from /calisma/F-001/kod/proje/test/sayac.test.mjs",
    "    at finalizeResolution (node:internal/modules/esm/resolve:271:11)", "✖ test/sayac.test.mjs (123.5ms)", "ℹ fail 1"].join("\n");
  const TEST = ["proje/test/sayac.test.mjs"];

  it("kırmızı özeti fırlatılan hatayı yeriyle verir (SyntaxError, TypeError; yalnızca 'test failed' değil)", () => {
    const oz = kirmiziOzeti(YUKLENEMEYEN);
    expect(oz).toContain("SyntaxError: The requested module 'node:test' does not provide an export named 'expect'");
    expect(oz).toContain("import { test, expect } from 'node:test';\n               ^^^^^^");
    expect(oz).not.toContain("duration_ms");
    expect(kirmiziOzeti("  ✖ toplar\n    TypeError: Cannot read properties of undefined (reading 'x')\n")).toContain("TypeError: Cannot read properties");
    // Aynı hata, farklı süreyle: imza aynı
    expect(hataImzasi(kirmiziBulgusu("Testler", "node --test", YUKLENEMEYEN)))
      .toBe(hataImzasi(kirmiziBulgusu("Testler", "node --test", YUKLENEMEYEN.replaceAll("100.230125ms", "194.27ms").replace("113.440083", "201.1"))));
  });

  it("testin kendi yükleme hatası tanınır; üretim kodundaki eksik beklenen kırmızıdır", () => {
    expect(testYuklenemiyor(YUKLENEMEYEN, TEST)).toBe(["file:///calisma/F-001/kod/proje/test/sayac.test.mjs:1", "import { test, expect } from 'node:test';",
      "               ^^^^^^", "SyntaxError: The requested module 'node:test' does not provide an export named 'expect'"].join("\n"));
    // Kurulu olmayan paket, test dosyasından
    expect(testYuklenemiyor("Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'vitest' imported from /calisma/F-001/kod/proje/test/sayac.test.mjs", TEST))
      .toContain("Cannot find package 'vitest'");
    // Jest biçimi: sözdizimi hatası test dosyasında
    expect(testYuklenemiyor("    SyntaxError: /calisma/F-001/kod/proje/test/sayac.test.mjs: Unexpected token (3:5)", TEST)).toContain("Unexpected token");
    // Beklenen kırmızılar: üretim dosyası yok, üretim modülünde ad yok, sözdizimi hatası üretim kodunda; test dosyası listede değil
    expect(testYuklenemiyor(URETIM_YOK, TEST)).toBeNull();
    expect(testYuklenemiyor("file:///calisma/F-001/kod/proje/test/sayac.test.mjs:2\nSyntaxError: The requested module '../sayac.mjs' does not provide an export named 'kelimeSay'", TEST)).toBeNull();
    expect(testYuklenemiyor("file:///calisma/F-001/kod/proje/sayac.mjs:3\n  return x +;\n           ^\nSyntaxError: Unexpected token ';'", TEST)).toBeNull();
    expect(testYuklenemiyor(YUKLENEMEYEN, ["proje/test/baska.test.mjs"])).toBeNull();
    expect(testYuklenemiyor(YUKLENEMEYEN, [])).toBeNull();
  });

  it("geçen testlerin adları: node --test (spec ve TAP), jest/vitest; yalnızca sayı yazan koşucuda boş", () => {
    expect(gecenTestler("✔ TS-01: kelimeSay(\"  a   b \") 2 döner (0.82025ms)\n✔ TS-02: boş metin 0 (0.05ms)\nℹ tests 2\nℹ pass 2\n"))
      .toEqual(["TS-01: kelimeSay(\"  a   b \") 2 döner", "TS-02: boş metin 0"]);
    expect(gecenTestler("TAP version 13\n# Subtest: toplar\nok 1 - toplar\n  ---\n  duration_ms: 0.4\n  ...\nok 2 - böler\n1..2\n# pass 2\n")).toEqual(["toplar", "böler"]);
    expect(gecenTestler(" PASS  test/a.test.js\n  ✓ toplar (3 ms)\n  ✓ böler (1 ms)\n")).toEqual(["toplar", "böler"]);
    expect(gecenTestler("Tests run: 4, Failures: 0, Errors: 0, Skipped: 0\nBUILD SUCCESS\n")).toEqual([]);
  });

  const kalanTesti = (c: AjanCagrisi, jestYazimi: boolean, uretim = "../../src/taksit.mjs") => yaz(c.cwd, "proje/test/kovan/kabul.test.mjs", (jestYazimi
    ? ['import { test, expect } from "node:test";', `import { taksitPlani } from "${uretim}";`,
      'test("kalan kuruş son taksite eklenir", () => { expect(taksitPlani(10000, 3)).toEqual([3333, 3333, 3334]); });']
    : ['import assert from "node:assert/strict";', 'import { test } from "node:test";', `import { taksitPlani } from "${uretim}";`,
      'test("kalan kuruş son taksite eklenir", () => { assert.deepEqual(taksitPlani(10000, 3), [3333, 3333, 3334]); });']).join("\n") + "\n");

  it("önce kırmızı: test kendi hatasıyla yüklenemiyorsa kırmızı geçersizdir; kilitlenmez, test yazarına bulguyla döner", async () => {
    let n = 0;
    const betik = new BetikMotor("deneme", (c) => {
      if (c.asama_id !== "kiran-test" || c.gorev_turu !== "uret") return null;
      kalanTesti(c, ++n === 1);
      return { metin: n === 1 ? "Kabul testi yazıldı." : "Test node:assert ile yeniden yazıldı." };
    });
    const k = await kovanOlustur({ motorlar: motorlar(betik) });
    const fid = await k.ork.yeniFikir("", HATA, "is", "deneme", { proje: projeKopyasi() });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    k.ork.cevapla(fid, kart());
    await bekle(k, fid, bekliyor("insan"), 60_000);
    const adimlar = k.depo.adimlar(fid);
    const kontrol = adimlar.filter((s) => s.asama_id === "kiran-test" && s.tip === "kontrol");
    expect(kontrol.map((s) => s.durum)).toEqual(["kirmizi", "yesil"]);
    expect(kontrol[0].ozet).toMatch(/^Kırmızı, ama geçersiz: test kendi hatasıyla yüklenemiyor · SyntaxError: The requested module 'node:test'/);
    expect(kontrol[1].ozet).toMatch(/^Beklendiği gibi kırmızı/);
    const ikinci = istemi(k, fid, adimlar.filter((s) => s.asama_id === "kiran-test" && s.tip === "uret")[1].id);
    expect(ikinci).toContain("### Önce kırmızı: KIRMIZI, AMA GEÇERSİZ");
    expect(ikinci).toContain("does not provide an export named 'expect'");
    expect(adimlar.filter((s) => s.durum === "kilit")).toHaveLength(1);   // yalnızca düzeltilmiş test kilitlendi
    await k.ork.kapat();
  });

  it("kod aşamasında kilitli test yüklenemiyorsa tur harcamadan sana çıkar; kabul testine dönüşle düzelir; teslimde ölçütler ve geçen testler", async () => {
    // Test, henüz olmayan bir üretim dosyasını içe alır: kilitlenirken hata "dosya yok"tur (beklenen kırmızı), testin kendi hatası görünmez
    const sayac = { test: 0, kod: 0 };
    const betik = new BetikMotor("deneme", (c) => {
      if (c.gorev_turu !== "uret") return null;
      if (c.asama_id === "kiran-test") {
        kalanTesti(c, ++sayac.test === 1, "../../src/kalan.mjs");
        return { metin: "Kabul testi yazıldı." };
      }
      if (c.asama_id === "duzeltme") {
        sayac.kod++;
        yaz(c.cwd, "proje/src/kalan.mjs", 'export { taksitPlani } from "./taksit.mjs";\n');
        const yol = path.join(c.cwd, "proje", "src", "taksit.mjs");
        fs.writeFileSync(yol, fs.readFileSync(yol, "utf8").replace("  return Array.from({ length: adet }, () => taksit);",
          "  const kalan = toplamKurus - taksit * adet;\n  return Array.from({ length: adet }, (_, i) => (i === adet - 1 ? taksit + kalan : taksit));"));
        return { metin: "kalan.mjs eklendi; kalan kuruş son taksite ekleniyor." };
      }
      return null;
    });
    const k = await kovanOlustur({ motorlar: motorlar(betik) });
    const fid = await k.ork.yeniFikir("", HATA, "is", "deneme", { proje: projeKopyasi() });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    k.ork.cevapla(fid, kart());
    let f = await bekle(k, fid, bekliyor("tur_siniri"), 60_000);
    expect(f.bekleme).toMatchObject({ baslik: "Kilitli test yüklenemiyor", asama_id: "duzeltme" });
    expect(f.tur).toBe(1);
    expect(sayac.kod).toBe(1);
    expect(f.bekleme!.mesaj).toContain("Test kilitli olduğu için yazılımcı bunu kodla düzeltemez.");
    expect(f.bekleme!.secenekler.map((s) => s.anahtar)).toEqual(["kabul_testine_don", "bir_tur_daha", "devam", "durdur"]);
    expect(f.bekleme!.secenekler[0]).toMatchObject({ onerilen: true });
    expect(f.bekleme!.detay).toMatch(/Kilitli testin hatası:\n```\n[^`]*kabul\.test\.mjs:1\n[^`]*SyntaxError: The requested module 'node:test' does not provide an export named 'expect'\n```/);
    // Yazılımcının gördüğü bulgu da asıl satırı taşır
    expect(f.bekleme!.detay).toContain("GÖRÜLEN (başarısız testler ve hata satırları; çıktının tamamı değil):");
    expect(f.bekleme!.detay!.split("GÖRÜLEN")[1]).toContain("does not provide an export named 'expect'");

    k.ork.kararVer(fid, "kabul_testine_don", "node:test'te expect yok; node:assert/strict kullan.");
    f = await bekle(k, fid, bekliyor("insan"), 60_000);
    expect(sayac).toEqual({ test: 2, kod: 1 });   // kod korunur, yeniden yazılmaz
    const ozet = f.bekleme!.detay!;
    expect(ozet).toContain("Kabul ölçütleri (iş kartı):\n  1. Taksitlerin toplamı her zaman toplam tutara eşittir\n  2. Bölümden kalan kuruş son taksite eklenir");
    expect(ozet).toMatch(/Son yeşil koşuda geçen testler \(\d+\):\n(?:  ✔ .+\n)*  ✔ kalan kuruş son taksite eklenir\n/);
    expect(dosya(k, fid, "cikti/degisiklik-notu.md")).toContain("## Son yeşil koşuda geçen testler\n\n");
    expect(dosya(k, fid, "cikti/degisiklik-notu.md")).toContain("- ✔ `kalan kuruş son taksite eklenir`");
    await k.ork.kapat();
  });

  it("aynı hata durağı: sınır ihlali notları her turda değişse de hata aynıysa iki turda sana çıkar", async () => {
    let n = 0;
    const betik = new BetikMotor("deneme", (c) => {
      if (c.asama_id !== "duzeltme" || c.gorev_turu !== "uret") return null;
      n++;
      yaz(c.cwd, `proje/notlar-${n}.md`, "alan dışı\n");   // her turda başka bir alan dışı dosya: ihlal notu değişir
      return n <= 2 ? { metin: `deneme ${n}` } : null;
    });
    const k = await kovanOlustur({ motorlar: motorlar(betik) });
    const fid = await k.ork.yeniFikir("", HATA, "is", "deneme", { proje: projeKopyasi() });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    k.ork.cevapla(fid, kart());
    const f = await bekle(k, fid, bekliyor("tur_siniri"), 60_000);
    expect(f.bekleme).toMatchObject({ baslik: "Aynı hata iki kez", asama_id: "duzeltme" });
    expect(f.tur).toBe(2);
    expect(f.bekleme!.detay).toContain("proje/notlar-2.md (alan dışı)");
    await k.ork.kapat();
  });
});
