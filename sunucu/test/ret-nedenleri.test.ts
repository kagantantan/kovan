// Ret nedenleri: tur sınırında hangi tür engelin (test, sistem denetimi, onay kurulu) olduğu ve tek cümlelik nedeni;
// hatayı yutan betiğin sahte yeşili; Vitest'in Kovan'ın kendi ayarını bulmaması; Büyük Birader'in metinden okunan hükmü;
// DÜZELT ile birlikte sorulan sorunun kaybolmaması.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { AjanCagrisi, AjanSonucu, Motor } from "../src/motor.js";
import { basarisizlikIzi, turSiniriNedeni } from "../src/orkestrator.js";
import { BetikMotor, bekle, bekliyor, dosya, geciciKok, kovanOlustur, ORNEK_MINI, SahteMotor } from "./yardimci/ortam.js";

type Betik = (c: AjanCagrisi) => Partial<AjanSonucu> | null;
const motorlar = (betik: Betik) => new Map<string, Motor>([
  ["deneme", new BetikMotor("deneme", betik)], ["claude", new SahteMotor("claude")], ["qwen-yerel", new SahteMotor("qwen-yerel", true)],
]);

describe("Başarısızlık izi (hatayı yutan betik)", () => {
  it("yaygın koşucuların başarısız özetini bulur; geçen özeti başarısız saymaz", () => {
    expect(basarisizlikIzi(" Test Files  2 failed (2)\n      Tests  no tests")).toBe("Test Files  2 failed");
    expect(basarisizlikIzi("      Tests  1 failed | 4 passed (5)")).toBe("Tests  1 failed");
    expect(basarisizlikIzi("Tests:       1 failed, 3 passed, 4 total")).toMatch(/^Tests:\s+1 failed/);
    expect(basarisizlikIzi("  2 passed (3.1s)\n  1 failed\n")).toBe("1 failed");
    expect(basarisizlikIzi("[INFO] BUILD FAILURE")).toBe("BUILD FAILURE");
    expect(basarisizlikIzi("Tests run: 5, Failures: 0, Errors: 2, Skipped: 0")).toMatch(/Errors: 2/);
    expect(basarisizlikIzi("ℹ tests 6\nℹ pass 5\nℹ fail 1")).toBe("ℹ fail 1");
    expect(basarisizlikIzi("===== 1 failed, 2 passed in 0.12s =====")).toMatch(/1 failed/);
    for (const gecen of [" Test Files  3 passed (3)", "Tests:       4 passed, 4 total", "Tests run: 5, Failures: 0, Errors: 0", "ℹ fail 0", "BUILD SUCCESS", ""]) {
      expect(basarisizlikIzi(gecen), gecen).toBeNull();
    }
  });
});

describe("Tur sınırının nedeni", () => {
  it("engelin türüne göre başlık ve tek cümle", () => {
    expect(turSiniriNedeni("### Altyapı çalışıyor: KIRMIZI\nKomut: `bash test-be.sh`\n```\nNo test files found\n```")).toEqual({
      baslik: "Testler geçmedi", cumle: "Test komutu (bash test-be.sh) hata verdi; onay kurulu bu yüzden çağrılmadı.",
    });
    expect(turSiniriNedeni("### Karar özeti: GEÇERSİZ\n- Belgede kovan-ozet bloğu yok.\n\n### Sınır ihlali\nfrontend/x yazdı")).toEqual({
      baslik: "Sistem denetimi geçmedi", cumle: "Ajanın çıktısı sistem denetiminden geçmedi: Karar özeti. Ajan izin verilen alanın dışına yazdı; sistem geri aldı.",
    });
    expect(turSiniriNedeni("### Mevzuat (Mevzuat ve Uyum): DÜZELT\nGerekçe: x\n- a\n\n### Kapsam onayı (Ürün Sahibi): DÜZELT\nGerekçe: y")).toEqual({
      baslik: "Onay kurulu ikna olmadı", cumle: "Onay kurulundan 2 üye düzeltme istedi: Mevzuat ve Uyum, Ürün Sahibi.",
    });
    expect(turSiniriNedeni("### ADR biçimi: GEÇERSİZ\n- x\n\n### Analist onayı (İş Analisti): DÜZELT\nGerekçe: z").baslik).toBe("Aşama tamamlanamadı");
    // İnsanın notu ya da belge içi başlıklar engel sayılmaz
    expect(turSiniriNedeni("### İnsanın notu\nkişisel veri yok").cumle).toBe("Ayrıntı aşağıda.");
  });
});

const AKIS = `ad: Komutlu
aciklama: Test komutu ve onaycı.
fikir_butcesi_usd: 5
asamalar:
  - id: altyapi
    ad: Test altyapısı
    ajan: test-otomasyon
    calisma_dizini: kod
    gorev: Altyapıyı kur.
    girdiler: [fikir]
    cikti: altyapi
    yazabilir: [testler]
    dogrulama:
      - ad: Altyapı çalışıyor
        komut: "printf ' Test Files  2 failed (2)\\\\n'; exit 0"
      - ad: Altyapı onayı
        inceleyen: test-analisti
    en_fazla_tur: 1
  - id: kabul
    ad: Kabul
    tur: insan
    soru: Tamam mı?
`;

describe("Komut denetimi", () => {
  it("0 ile biten ama başarısız test gösteren komut kırmızıdır; ekran test engelini ve nedenini yazar; Vitest durağı konur", async () => {
    const incelemeler: string[] = [];
    const k = await kovanOlustur({ kok: geciciKok({ komutlu: AKIS }), motorlar: motorlar((c) => {
      if (c.gorev_turu === "inceleme") { incelemeler.push(c.rol); return null; }
      return c.gorev_turu === "uret" ? { metin: "Altyapı kuruldu." } : null;
    }), ayar: { ajan_sorulari: false } });
    const fid = await k.ork.yeniFikir("", ORNEK_MINI, "komutlu", "deneme");
    const f = await bekle(k, fid, bekliyor("tur_siniri"));

    const kontrol = k.ork.fikirDetayi(fid).adimlar.find((a) => a.tip === "kontrol")!;
    expect(kontrol.durum).toBe("kirmizi");
    expect(kontrol.ozet).toBe('Kırmızı (çıkış kodu 0, ama "Test Files  2 failed") · betik hatayı yutuyor olabilir');
    expect(dosya(k, fid, kontrol.dosya!)).toContain("kırmızı sayıldı");
    expect(incelemeler).toEqual([]);                                   // kırmızıda kurul çağrılmaz
    expect(f.bekleme).toMatchObject({ baslik: "Testler geçmedi" });
    expect(f.bekleme!.mesaj).toBe("'Test altyapısı' 1 turda tamamlanamadı. Test komutu (printf ' Test Files  2 failed (2)\\n'; exit 0) hata verdi; " +
      "onay kurulu bu yüzden çağrılmadı. Ayrıntı aşağıda; nasıl ilerleyelim?");
    expect(f.bekleme!.detay).toContain("Betik hatayı yutuyor olabilir");

    // Projenin testi Kovan'ın kendi vitest.config.ts'ini bulmasın: fikrin klasöründe boş ayar durur, ajanların yazma alanı dışında
    const durak = path.join(k.calisma, fid, "vitest.config.mjs");
    expect(fs.readFileSync(durak, "utf8")).toMatch(/export default \{\};\n$/);
  });
});

const BELGE_AKISI = `ad: Belgeli
aciklama: Tek onaycılı belge aşaması.
fikir_butcesi_usd: 5
asamalar:
  - id: analiz
    ad: Analiz
    ajan: analist
    gorev: Analizi yaz.
    girdiler: [fikir]
    cikti: analiz
    dogrulama:
      - ad: Mevzuat
        inceleyen: mevzuat
    en_fazla_tur: 3
  - id: kabul
    ad: Kabul
    tur: insan
    soru: Tamam mı?
`;

describe("Onaycının sorusu", () => {
  it("DÜZELT ile birlikte sorulan soru sahibine gelir; cevap karar defterine, bulgular üreticiye gider", async () => {
    const cagrilar: AjanCagrisi[] = [];
    const soru = { baslik: "Faiz kişisel veri mi", soru: "Kullanıcının girdiği faiz oranı kişisel veri sayılsın mı?", coklu: false, insan: true,
      secenekler: [{ etiket: "Evet (Önerilen)", aciklama: "Rıza metni gerekir" }, { etiket: "Hayır", aciklama: "Simülasyon verisi; rıza gerekmez" }] };
    const k = await kovanOlustur({ kok: geciciKok({ belgeli: BELGE_AKISI }), motorlar: motorlar((c) => {
      cagrilar.push(c);
      if (c.gorev_turu === "uret") return { metin: "# Analiz\nKredi hesabı." };
      if (c.gorev_turu !== "inceleme") return null;
      const cevaplandi = c.istem.includes("### Faiz kişisel veri mi");
      // Yerel modeller yapısal çıktı vermez: karar metindeki JSON'dan okunur
      return { metin: "```json\n" + JSON.stringify(cevaplandi ? { karar: "ONAY", gerekce: "Kişisel veri yok.", bulgular: [] }
        : { karar: "DUZELT", gerekce: "Rıza metni eksik.", bulgular: ["Açık rıza metni yok"], sorular: [soru] }) + "\n```" };
    }), ayar: { ajan_sorulari: true } });
    const fid = await k.ork.yeniFikir("", ORNEK_MINI, "belgeli", "deneme");

    const f = await bekle(k, fid, bekliyor("ajan_sorusu"));
    expect(f.bekleme!.sorular!.map((s) => s.baslik)).toEqual(["Faiz kişisel veri mi"]);
    expect(k.ork.fikirDetayi(fid).adimlar.find((a) => a.tip === "inceleme")!.ozet).toMatch(/^1 bulgu · Rıza metni eksik\. · 1 soru$/);
    k.ork.cevapla(fid, [{ secilenler: ["Hayır"] }]);
    await bekle(k, fid, bekliyor("insan"));

    expect(k.ork.kararlar(fid).at(-1)).toMatchObject({ baslik: "Faiz kişisel veri mi", cevap: "Hayır", karar_veren: "insan" });
    const ikinci = cagrilar.filter((c) => c.gorev_turu === "uret")[1].istem;
    expect(ikinci).toContain("### Mevzuat (Mevzuat ve Uyum): DÜZELT");   // bulgu kaybolmadı
    expect(ikinci).toContain("Karar (projenin sahibi): Hayır");
  });
});

describe("Büyük Birader hükmü metinden", () => {
  it("yapısal çıktı vermeyen motorda hüküm JSON metinden okunur", async () => {
    const AKIS_BB = BELGE_AKISI.replace("      - ad: Mevzuat\n        inceleyen: mevzuat\n", "");
    const k = await kovanOlustur({ kok: geciciKok({ belgeli: AKIS_BB }), motorlar: motorlar((c) => {
      if (c.rol === "buyuk-birader") return { metin: "Değerlendirdim.\n```json\n" + JSON.stringify({ hukum: "DIKKAT", ozet: "Bir risk var.", bulgular: [], oneri: "" }) + "\n```" };
      // Büyük Birader açıkken her aşamadan karar özeti istenir
      return c.gorev_turu === "uret" ? { metin: "# Analiz\nKredi hesabı.\n\n```kovan-ozet\nkararlar:\n  - baslik: Kapsam\n    karar: Kredi hesabı yapılır.\n    neden: Fikir.\n```" } : null;
    }), ayar: { ajan_sorulari: false, buyuk_birader: { acik: true, en_fazla_veto: 2 } } });
    const fid = await k.ork.yeniFikir("", ORNEK_MINI, "belgeli", "deneme");
    await bekle(k, fid, bekliyor("insan"));
    expect(k.ork.fikirDetayi(fid).birader.map((b) => `${b.asama_id}:${b.hukum}`)).toEqual(["analiz:DIKKAT"]);
  });
});
