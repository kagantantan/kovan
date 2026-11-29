// Teslimde dene: Kovan'ın koşturduğu komutların temiz ortamı, ölçüt ↔ test eşlemesi (K1, K2 …), iş kartında deneme
// komutu, kabul kapısında geçici kopyada deneme (istek komut taşımaz), teslimde komutu değiştirme, kanıt paketi.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { komutOrtami, type MotorAyari } from "../src/ayarlar.js";
import { olcutEtiketleri, olcutKanitlari } from "../src/geri-bildirim.js";
import type { AjanCagrisi, AjanSonucu, Motor } from "../src/motor.js";
import { isCikar, isGovdesiniOnar } from "../src/plan.js";
import { KOK, SahteMotor, bekle, bekliyor, dosya, istemi, kovanOlustur } from "./yardimci/ortam.js";

const ORNEK_PROJE = path.join(KOK, "ornekler", "proje-ornek");
const HATA = "100,00 TL 3 taksite bölününce taksitlerin toplamı 99,99 TL ediyor; kalan kuruş kayboluyor. Düzelt.";
const HOST = { host: "127.0.0.1:8765" };
const GIZLI = "gizli-anahtar-123";
const DENEME_KOMUTU = "node src/dene.mjs";
const blok = (govde: string) => "# İş kartı\n\n```kovan-is\n" + govde + "\n```";
const projeKopyasi = () => {
  const p = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "kovan-dene-test-")), "taksit-hesap");
  fs.cpSync(ORNEK_PROJE, p, { recursive: true });
  return p;
};
// Yazılımcının eklediği deneme girişi: stdin'den tutar ve adet okur; çalışma dizinine iz bırakır, ortamdaki anahtarı yazdırır
const DENE_BETIGI = ['import fs from "node:fs";', 'import { taksitPlani } from "./taksit.mjs";',
  'const [tutar, adet] = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);', 'fs.writeFileSync("iz.txt", "deneme yazdı");',
  'console.log(taksitPlani(tutar, adet).join(" "));', 'console.log("anahtar:" + (process.env.KOVAN_LLM_ANAHTAR ?? "yok"));', ""].join("\n");

/**
 * Deneme motoru, üç ekle: iş kartı bir deneme komutu önerir; kabul testinin iki testi K1 ve K2 etiketlidir ve test dosyası
 * ortamdaki anahtarı yazdırır; kod aşaması yazma alanına bir deneme girişi ekler.
 */
class DeneyenMotor extends SahteMotor {
  constructor(private oneri: string | null = DENEME_KOMUTU) { super("deneme"); }
  override async calistir(c: AjanCagrisi): Promise<AjanSonucu> {
    const r = await super.calistir(c);
    if (c.gorev_turu !== "uret") return r;
    if (c.asama_id === "kesif" && this.oneri) return { ...r, metin: r.metin.replace("```kovan-is\n", `\`\`\`kovan-is\ndeneme: ${this.oneri}\n`) };
    if (c.asama_id === "kiran-test") {
      const yol = path.join(c.cwd, "proje", "test", "kovan", "kalan-kurus.test.mjs");
      let n = 0;
      const metin = fs.readFileSync(yol, "utf8").replace(/test\("/g, (m) => (++n <= 2 ? `test("K${n} ` : m));
      fs.writeFileSync(yol, `${metin}\nconsole.log("ortam:" + (process.env.KOVAN_LLM_ANAHTAR ?? "yok"));\n`);
    }
    if (c.asama_id === "duzeltme") fs.writeFileSync(path.join(c.cwd, "proje", "src", "dene.mjs"), DENE_BETIGI);
    return r;
  }
}
const motorlar = (m: Motor) => new Map<string, Motor>([["deneme", m], ["claude", new SahteMotor("claude")], ["qwen-yerel", new SahteMotor("qwen-yerel", true)]]);
const kart = (deneme: { secilenler: string[]; serbest?: string }) =>
  [{ secilenler: ["Hata düzeltme"] }, { secilenler: ["Onayla"] }, { secilenler: ["npm test"] }, deneme, { secilenler: ["Onayla"] }];

/** Testin süresince ortama bir anahtar koyar (Kovan'ın koşturduğu komutlar onu görmemeli). */
async function anahtarla(is: () => Promise<void>): Promise<void> {
  const eski = process.env.KOVAN_LLM_ANAHTAR;
  process.env.KOVAN_LLM_ANAHTAR = GIZLI;
  try { await is(); } finally { if (eski === undefined) delete process.env.KOVAN_LLM_ANAHTAR; else process.env.KOVAN_LLM_ANAHTAR = eski; }
}

describe("Teslimde dene, ölçüt ↔ test eşlemesi ve temiz ortam", () => {
  it("komut ortamı: KOVAN_LLM_ANAHTAR ve ayardaki anahtar değişkenleri silinir; gerisi kalır, kaynak değişmez", () => {
    const kaynak: NodeJS.ProcessEnv = { PATH: "/bin", KOVAN_LLM_ANAHTAR: "a", KURUM_ANAHTARI: "b", BASKA: "c" };
    const motor = { tur: "openai", adres: "http://llm.kurum.local/v1", model: "qwen", anahtar_degiskeni: "KURUM_ANAHTARI" } as MotorAyari;
    expect(komutOrtami({ kurum: motor, yerel: { tur: "ollama", adres: "http://127.0.0.1:11434", model: "qwen3:8b" } }, kaynak)).toEqual({ PATH: "/bin", BASKA: "c" });
    expect(kaynak).toMatchObject({ KOVAN_LLM_ANAHTAR: "a", KURUM_ANAHTARI: "b" });
  });

  it("ölçüt etiketleri ve kanıtları: test adından, yoksa kilitli test dosyasından; etiketsiz testler ayrı", () => {
    expect(olcutEtiketleri("K1 toplam · K2, K3 ve K10 · K1_java_metodu")).toEqual([1, 2, 3, 10]);
    expect(olcutEtiketleri("TK1 k1 test_K2 K123")).toEqual([]);
    const r = olcutKanitlari(["a", "b", "c"], ["K1 a olur", "K1 ve K2 birlikte", "etiketsiz", "K9 iş kartında yok"],
      [{ yol: "proje/test/TaksitTest.java", satirlar: ["class TaksitTest {", '  @DisplayName("K3 c olur")', '  // K3 yine'] }]);
    expect(r.olcutler.map((o) => [o.no, o.gecen, o.kaynakta])).toEqual([
      [1, ["K1 a olur", "K1 ve K2 birlikte"], []], [2, ["K1 ve K2 birlikte"], []], [3, [], ["proje/test/TaksitTest.java:2"]]]);
    expect(r.bagsiz).toEqual(["etiketsiz", "K9 iş kartında yok"]);
    expect(r.etiketli).toBe(true);
    expect(olcutKanitlari(["a"], ["etiketsiz"], [{ yol: "x", satirlar: ["test('a')"] }]).etiketli).toBe(false);
  });

  it("kovan-is: deneme yalnızca yalın akışta okunur, tek satır olmalı; iki noktalı komut tırnağa alınarak okunur", () => {
    const taraf = "taraflar:\n  be:\n    yazma_alani: [proje/src]\n    test_alani: proje/test/kovan";
    const yalin = "tur: hata\ngerekce: x\nkabul:\n  - a\n";
    expect(isCikar(blok(`${yalin}deneme: node cli.mjs\n${taraf}`), { yalin: true }).is!.deneme_komutu).toBe("node cli.mjs");
    expect(isCikar(blok(`${yalin}${taraf}`), { yalin: true }).is!.deneme_komutu).toBeUndefined();
    expect(isCikar(blok(`tur: hata\nboyut: kucuk\ngerekce: x\ndeneme: node cli.mjs\n${taraf}`)).is!.deneme_komutu).toBeUndefined();
    expect(isCikar(blok(`${yalin}deneme: |\n  a\n  b\n${taraf}`), { yalin: true }).hatalar!.join(" ")).toMatch(/deneme tek satırlık bir komut olmalı/);
    expect(isGovdesiniOnar('deneme: node -e "a: b"')).toBe('deneme: "node -e \\"a: b\\""');
    expect(isCikar(blok(`${yalin}deneme: node -e "console.log(1): 2"\n${taraf}`), { yalin: true }).is!.deneme_komutu).toBe('node -e "console.log(1): 2"');
  });

  it("iş kartı deneme komutunu sorar; kabul kapısında dene geçici kopyada koşar, istek komut taşımaz; ölçütler testlerle eşlenir; ortamda anahtar yok", () => anahtarla(async () => {
    const k = await kovanOlustur({ motorlar: motorlar(new DeneyenMotor()) });
    k.ork.deneSureMs = 10_000;
    const fid = await k.ork.yeniFikir("Kalan kuruş", HATA, "is", "deneme", { proje: projeKopyasi() });
    let f = await bekle(k, fid, bekliyor("ajan_sorusu"));
    expect(f.bekleme!.sorular!.map((s) => s.baslik)).toEqual(["İş türü", "Kabul ölçütleri", "Test komutu", "Deneme komutu", "Yazma alanı"]);
    expect(f.bekleme!.sorular![3].secenekler.map((o) => o.etiket)).toEqual([`${DENEME_KOMUTU} (Önerilen)`, "Deneme komutu yok"]);
    expect(k.ork.fikirDetayi(fid).dene_acik).toBe(false);
    await expect(k.ork.dene(fid, "")).rejects.toThrow(/yalnızca kabul kapısında/);

    k.ork.cevapla(fid, kart({ secilenler: [DENEME_KOMUTU] }));
    f = await bekle(k, fid, bekliyor("insan"), 60_000);
    let d = k.ork.fikirDetayi(fid);
    expect(d.is!.deneme_komutu).toBe(DENEME_KOMUTU);
    expect(d.kararlar.map((x) => `${x.baslik}: ${x.cevap}`)).toContain(`Deneme komutu: ${DENEME_KOMUTU}`);
    expect(d.dene_acik).toBe(true);
    expect(istemi(k, fid, d.adimlar.find((s) => s.asama_id === "duzeltme" && s.tip === "uret")!.id))
      .toContain(`Projenin sahibi teslimde işi şu komutla deneyecek (proje kökünde, girdi stdin'den): \`${DENEME_KOMUTU}\``);

    // Test komutu ajanın yazdığı testi koşar; o test ortamdaki anahtarı göremez
    const kontrol = d.adimlar.filter((s) => s.tip === "kontrol" && s.dosya?.endsWith("-kontrol.txt")).map((s) => dosya(k, fid, s.dosya!)).join("\n");
    expect(kontrol).toContain("ortam:yok");
    expect(kontrol).not.toContain(GIZLI);

    // Teslim özeti: her ölçütün yanında onu sınayan test; etiketsiz ölçüt açıkça görünür
    const ozet = f.bekleme!.detay!;
    expect(ozet).toContain("Kabul ölçütleri ve kanıtları:\n  1. Taksitlerin toplamı her zaman toplam tutara eşittir\n     ✔ K1 TS-1: taksitlerin toplamı tutara eşittir");
    expect(ozet).toContain("  2. Bölümden kalan kuruş son taksite eklenir\n     ✔ K2 TS-2: kalan kuruş son taksite eklenir");
    expect(ozet).toContain("  3. Tam bölünen tutarlarda sonuç değişmez\n     — bu ölçütü sınayan test bulunamadı (K3 etiketli test yok)");
    expect(ozet).toMatch(/Ölçüte bağlanmamış geçen testler \(\d+\):\n  ✔ /);
    let not = dosya(k, fid, "cikti/degisiklik-notu.md");
    expect(not).toContain("## Kabul ölçütleri ve kanıtları\n\n| Ölçüt | Kanıt |\n|---|---|\n| 1. Taksitlerin toplamı her zaman toplam tutara eşittir | ✔ K1 TS-1");
    expect(not).toContain(`- Deneme komutu: \`${DENEME_KOMUTU}\``);
    expect(not).toContain(`Deneme komutu var (\`${DENEME_KOMUTU}\`); teslimde denenmedi.`);

    // Dene: geçici kopyada, girdi stdin'den; çalışma kopyası, yama ve ortam temiz kalır
    const yama = dosya(k, fid, "cikti/degisiklik.patch");
    const r = await k.ork.dene(fid, "10000 3\n");
    expect(r).toMatchObject({ kod: 0, komut: DENEME_KOMUTU, girdi: "10000 3\n", zaman_asimi: false, kesildi: false });
    expect(r.cikti).toContain("3333 3333 3334");
    expect(r.cikti).toContain("anahtar:yok");
    expect(fs.existsSync(path.join(k.calisma, fid, "kod", "proje", "iz.txt"))).toBe(false);
    expect(fs.existsSync(path.join(k.calisma, fid, ".kovan", "dene"))).toBe(false);
    expect(dosya(k, fid, "cikti/degisiklik.patch")).toBe(yama);
    d = k.ork.fikirDetayi(fid);
    expect(d.denemeler.map((x) => x.girdi)).toEqual(["10000 3\n"]);
    not = dosya(k, fid, "cikti/degisiklik-notu.md");
    expect(not).toMatch(/## Senin denemelerin\n\nYamalı projenin geçici bir kopyasında[^\n]*\n\n### [^\n]* · çıkış kodu 0 · /);
    expect(not).toContain("Girdi:\n```text\n10000 3\n\n```");
    expect(not).toContain("3333 3333 3334");
    expect(not).not.toContain("teslimde denenmedi");

    // API: istek yalnızca girdiyi taşır; içindeki komut yok sayılır. Başka kökenden istek reddedilir.
    const y = await k.app.inject({ method: "POST", url: `/api/fikirler/${fid}/dene`, headers: HOST, payload: { girdi: "100 4", komut: "echo KOMUT-ENJEKSIYONU" } });
    expect(y.statusCode).toBe(200);
    expect(y.json()).toMatchObject({ komut: DENEME_KOMUTU, kod: 0 });
    expect(y.json().cikti).toContain("25 25 25 25");
    expect(y.json().cikti).not.toContain("KOMUT-ENJEKSIYONU");
    expect((await k.app.inject({ method: "POST", url: `/api/fikirler/${fid}/dene`, headers: { ...HOST, origin: "null" }, payload: { girdi: "" } })).statusCode).toBe(403);
    expect((await k.app.inject({ method: "POST", url: `/api/fikirler/${fid}/deneme-komutu`, headers: { ...HOST, origin: "https://kotu.example" }, payload: { komut: "x" } })).statusCode).toBe(403);

    // Süre sınırı; komut değişikliği senin kararın, karar defterine geçer
    expect(() => k.ork.denemeKomutuDegistir(fid, "a\nb")).toThrow(/tek satır/);
    k.ork.denemeKomutuDegistir(fid, "sleep 30");
    expect(k.ork.fikirDetayi(fid).kararlar.at(-1)).toMatchObject({ baslik: "Deneme komutu", cevap: "sleep 30", karar_veren: "insan", soran: "Kovan (teslim)" });
    k.ork.deneSureMs = 300;
    const z = await k.ork.dene(fid, "");
    expect(z).toMatchObject({ komut: "sleep 30", zaman_asimi: true });
    expect(z.cikti).toContain("süre sınırı aşıldı");
    await expect(k.ork.dene(fid, "x".repeat(20_001))).rejects.toThrow(/en fazla 20.000 karakter/);

    // Kabulden sonra dene kapanır
    k.ork.kararVer(fid, "kabul", "");
    await bekle(k, fid, (x) => x.durum === "tamamlandi");
    expect(k.ork.fikirDetayi(fid).dene_acik).toBe(false);
    await expect(k.ork.dene(fid, "")).rejects.toThrow(/yalnızca kabul kapısında/);
    expect(() => k.ork.denemeKomutuDegistir(fid, "x")).toThrow(/yalnızca kabul kapısında/);
    await k.ork.kapat();
  }));

  it("öneri reddedilirse deneme komutu yürürlüğe girmez; teslimde yazılınca dene çalışır; öneri yoksa soru da yok", async () => {
    const k = await kovanOlustur({ motorlar: motorlar(new DeneyenMotor()) });
    const fid = await k.ork.yeniFikir("Kalan kuruş", HATA, "is", "deneme", { proje: projeKopyasi() });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    k.ork.cevapla(fid, kart({ secilenler: ["Deneme komutu yok"] }));
    await bekle(k, fid, bekliyor("insan"), 60_000);
    let d = k.ork.fikirDetayi(fid);
    expect(d.is!.deneme_komutu).toBeUndefined();
    expect(d.kararlar.map((x) => `${x.baslik}: ${x.cevap}`)).toContain("Deneme komutu: yok");
    expect(d.dene_acik).toBe(true);
    expect(dosya(k, fid, "cikti/degisiklik-notu.md")).not.toContain("## Senin denemelerin");
    await expect(k.ork.dene(fid, "")).rejects.toThrow(/Deneme komutu yok/);
    const y = await k.app.inject({ method: "POST", url: `/api/fikirler/${fid}/deneme-komutu`, headers: HOST, payload: { komut: ` ${DENEME_KOMUTU} ` } });
    expect(y.statusCode).toBe(200);
    d = k.ork.fikirDetayi(fid);
    expect(d.is!.deneme_komutu).toBe(DENEME_KOMUTU);
    expect((await k.ork.dene(fid, "9 2")).cikti).toContain("4 5");
    await k.ork.kapat();

    // Öneri yoksa iş kartında soru da yok (deneme motorunun kendisi önermez)
    const k2 = await kovanOlustur({ motorlar: motorlar(new DeneyenMotor(null)) });
    const fid2 = await k2.ork.yeniFikir("Kalan kuruş", HATA, "is", "deneme", { proje: projeKopyasi() });
    const f2 = await bekle(k2, fid2, bekliyor("ajan_sorusu"));
    expect(f2.bekleme!.sorular!.map((s) => s.baslik)).toEqual(["İş türü", "Kabul ölçütleri", "Test komutu", "Yazma alanı"]);
    await k2.ork.kapat();
  });
});
