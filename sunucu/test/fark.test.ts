// Değişiklikler görünümü: yama (cikti/degisiklik.patch) satır satır ayrıştırılır; ekranda görülen ile projeye uygulanan aynı
// metindir. Ayrıştırma, yamayı üreten kodun (yamaUret) çıktısıyla sınanır: eski dosyaya uygulanınca yeni dosyayı vermeli.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FARK_DOSYA_SINIRI, farkCoz, farkDerle, farkSinirla } from "../src/fark.js";
import type { Motor } from "../src/motor.js";
import { yamaUret } from "../src/proje.js";
import type { FarkDosyasi } from "../src/tipler.js";
import { KOK, SahteMotor, bekle, bekliyor, dosya, kovanOlustur } from "./yardimci/ortam.js";

const satirlar = (metin: string) => { const s = metin.split("\n"); if (s.at(-1) === "") s.pop(); return s; };
const yaz = (kok: string, yol: string, icerik: string | Buffer) => {
  const hedef = path.join(kok, yol);
  fs.mkdirSync(path.dirname(hedef), { recursive: true });
  fs.writeFileSync(hedef, icerik);
};

/** Ayrıştırılan parçaları eski dosyaya uygular; her satırın numarası ve metni de dosyalarla karşılaştırılır. */
function uygula(eski: string[], yeni: string[], d: FarkDosyasi): string[] {
  const cikti: string[] = [];
  let i = 0;
  for (const p of d.parcalar) {
    while (i < p.eski_bas - 1) cikti.push(eski[i++]);
    for (const s of p.satirlar) {
      if (s.tur === "not") continue;
      if (s.eski !== null) expect(eski[s.eski - 1], `${d.yol}: eski satır ${s.eski}`).toBe(s.metin);
      if (s.yeni !== null) expect(yeni[s.yeni - 1], `${d.yol}: yeni satır ${s.yeni}`).toBe(s.metin);
      if (s.tur === "ayni") { expect(s.eski).toBe(i + 1); cikti.push(eski[i++]); }
      else if (s.tur === "sil") { expect(s.eski).toBe(i + 1); i++; }
      else cikti.push(s.metin);
    }
  }
  while (i < eski.length) cikti.push(eski[i++]);
  return cikti;
}

function ikiAgac() {
  const kok = fs.mkdtempSync(path.join(os.tmpdir(), "kovan-fark-test-"));
  const [asil, calisan] = [path.join(kok, "asil"), path.join(kok, "calisan")];
  const uzun = Array.from({ length: 40 }, (_, n) => `export const s${n + 1} = ${n + 1};`);
  const dosyalar: Record<string, [string | Buffer | null, string | Buffer | null]> = {
    // Üç ayrı yerde değişiklik (değişen satır, silinen satır, sona eklenen satır): üç parça
    "src/faiz.mjs": [uzun.join("\n") + "\n", [...uzun.slice(0, 2), "export const yeni = 0;", ...uzun.slice(3, 30), ...uzun.slice(31), "export const son = 99;"].join("\n") + "\n"],
    // Başlık sanılabilecek içerik: silinen SQL yorumu yamada "--- ...", eklenen satır "+++ ..." görünür; yolda boşluk var
    "sql/gun sonu.sql": ["-- eski yorum\nSELECT 1;\ndiff --git a/x b/x\nSELECT 2;\n", "SELECT 1;\n++ garip satır\nSELECT 2;\n-- yeni yorum\n"],
    "src/yeni.mjs": [null, "export const GUN = 365;\nexport const AY = 12;"],   // sonunda satır sonu yok
    "src/eski.mjs": ["export const ESKI = 1;\nexport const ESKI2 = 2;\n", null],
    "bos.txt": [null, ""],
    "resim.bin": [Buffer.from([0, 1, 2, 3]), Buffer.from([0, 1, 2, 4])],
    "ayni.txt": ["değişmedi\n", "değişmedi\n"],
  };
  for (const [yol, [a, c]] of Object.entries(dosyalar)) {
    if (a !== null) yaz(asil, yol, a);
    if (c !== null) yaz(calisan, yol, c);
  }
  return { asil, calisan, dosyalar };
}

describe("Fark: yamanın satır satır hali", () => {
  it("yamaUret'in çıktısı ayrıştırılır: eski dosyaya uygulanınca yeni dosyayı verir; satır numaraları ve sayılar doğrudur", () => {
    const { asil, calisan, dosyalar } = ikiAgac();
    const y = yamaUret(asil, calisan);
    const cozulen = farkCoz(y.yama);
    // Yamadaki her metin dosyası bir kez görünür; içerikteki "diff --git", "--- ", "+++ " satırları dosya sanılmaz
    expect(cozulen.map((d) => `${d.yol} ${d.durum}`)).toEqual(["bos.txt eklendi", "sql/gun sonu.sql degisti", "src/eski.mjs silindi", "src/faiz.mjs degisti", "src/yeni.mjs eklendi"]);
    for (const d of cozulen) {
      const [a, c] = dosyalar[d.yol];
      const [eski, yeni] = [satirlar(String(a ?? "")), satirlar(String(c ?? ""))];
      expect(uygula(eski, yeni, d), d.yol).toEqual(yeni);
      const hepsi = d.parcalar.flatMap((p) => p.satirlar);
      expect(d.eklenen).toBe(hepsi.filter((s) => s.tur === "ekle").length);
      expect(d.silinen).toBe(hepsi.filter((s) => s.tur === "sil").length);
    }
    const bul = (yol: string) => cozulen.find((d) => d.yol === yol)!;
    expect(bul("src/faiz.mjs").parcalar.map((p) => `${p.eski_bas}/${p.yeni_bas}`)).toEqual(["1/1", "28/28", "38/37"]);
    expect(bul("src/faiz.mjs")).toMatchObject({ eklenen: 2, silinen: 2 });
    const sql = bul("sql/gun sonu.sql").parcalar.flatMap((p) => p.satirlar);
    expect(sql.filter((s) => s.tur === "sil").map((s) => s.metin)).toEqual(["-- eski yorum", "diff --git a/x b/x"]);
    expect(sql.filter((s) => s.tur === "ekle").map((s) => `${s.yeni}: ${s.metin}`)).toEqual(["2: ++ garip satır", "4: -- yeni yorum"]);
    expect(bul("src/yeni.mjs").parcalar[0].satirlar.map((s) => `${s.tur} ${s.yeni ?? "-"} ${s.metin}`))
      .toEqual(["ekle 1 export const GUN = 365;", "ekle 2 export const AY = 12;", "not - Dosyanın sonunda satır sonu yok"]);
    expect(bul("src/eski.mjs")).toMatchObject({ eklenen: 0, silinen: 2 });
    expect(bul("bos.txt")).toMatchObject({ eklenen: 0, silinen: 0, parcalar: [] });
  });

  it("özetle derlenir: sıra ve durum özetten; yamaya girmeyen dosya satırsız görünür; toplamlar tam", () => {
    const { asil, calisan } = ikiAgac();
    const y = yamaUret(asil, calisan);
    const f = farkDerle(y.yama, { dosya: "cikti/degisiklik.patch", dosyalar: y.dosyalar });
    expect(f.dosyalar.map((d) => d.yol)).toEqual(y.dosyalar.map((d) => d.yol));
    expect(f.dosyalar.find((d) => d.yol === "resim.bin")).toEqual({ yol: "resim.bin", durum: "degisti", ayri: true, eklenen: 0, silinen: 0, parcalar: [], kesildi: false });
    expect(f).toMatchObject({ dosya: "cikti/degisiklik.patch", eklenen: 6, silinen: 6, kesildi: false });
    // Boş yama: değişiklik yok
    expect(farkDerle("", { dosya: "cikti/degisiklik.patch", dosyalar: [] })).toEqual({ dosya: "cikti/degisiklik.patch", dosyalar: [], eklenen: 0, silinen: 0, kesildi: false });
  });

  it("gösterim sınırı: uzun dosya ve büyük yama kısaltılır, sayılar tam kalır", () => {
    const kok = fs.mkdtempSync(path.join(os.tmpdir(), "kovan-fark-sinir-"));
    const cok = Array.from({ length: FARK_DOSYA_SINIRI + 200 }, (_, n) => `satir ${n + 1}`).join("\n") + "\n";
    yaz(path.join(kok, "calisan"), "a-buyuk.txt", cok);
    yaz(path.join(kok, "calisan"), "b-kucuk.txt", "bir\niki\nüç\n");
    fs.mkdirSync(path.join(kok, "asil"));
    const y = yamaUret(path.join(kok, "asil"), path.join(kok, "calisan"));
    const f = farkDerle(y.yama, { dosya: "cikti/degisiklik.patch", dosyalar: y.dosyalar });
    const say = (d: FarkDosyasi) => d.parcalar.reduce((t, p) => t + p.satirlar.length, 0);
    expect(f.dosyalar.map((d) => `${d.yol} ${say(d)} ${d.eklenen} ${d.kesildi}`)).toEqual([`a-buyuk.txt ${FARK_DOSYA_SINIRI} ${FARK_DOSYA_SINIRI + 200} true`, "b-kucuk.txt 3 3 false"]);
    expect(f).toMatchObject({ eklenen: FARK_DOSYA_SINIRI + 203, kesildi: true });
    // Toplam sınırı dolunca sonraki dosyaların satırları gösterilmez, ama dosya ve sayıları listede kalır
    const dar = farkSinirla(farkCoz(y.yama), 10, 11);
    expect(dar.map((d) => `${d.yol} ${say(d)} ${d.eklenen} ${d.kesildi}`)).toEqual([`a-buyuk.txt 10 ${FARK_DOSYA_SINIRI + 200} true`, "b-kucuk.txt 1 3 true"]);
    expect(farkSinirla(farkCoz(y.yama), 10, 10)[1]).toMatchObject({ parcalar: [], eklenen: 3, kesildi: true });
  });

  it("başlıksız birleşik diff de okunur (satır sayısı yazılmamış parça tek satırdır)", () => {
    const d = farkCoz("--- a/not.txt\n+++ b/not.txt\n@@ -1 +1 @@\n-eski\n+yeni\n--- /dev/null\n+++ b/ek.txt\n@@ -0,0 +1,2 @@\n+bir\n+iki\n");
    expect(d.map((x) => `${x.yol} ${x.durum} +${x.eklenen} -${x.silinen}`)).toEqual(["not.txt degisti +1 -1", "ek.txt eklendi +2 -0"]);
    expect(d[0].parcalar[0].satirlar).toEqual([{ tur: "sil", eski: 1, yeni: null, metin: "eski" }, { tur: "ekle", eski: null, yeni: 1, metin: "yeni" }]);
  });
});

describe("Fark: yalın akışta", () => {
  const ORNEK_PROJE = path.join(KOK, "ornekler", "proje-ornek");
  const HATA = "100,00 TL 3 taksite bölününce taksitlerin toplamı 99,99 TL ediyor; kalan kuruş kayboluyor. Düzelt.";
  const HOST = { host: "127.0.0.1:8765" };
  const KART = [{ secilenler: ["Hata düzeltme"] }, { secilenler: ["Onayla"] }, { secilenler: ["npm test"] }, { secilenler: ["Onayla"] }];
  const motorlar = () => new Map<string, Motor>([["deneme", new SahteMotor("deneme")], ["claude", new SahteMotor("claude")], ["qwen-yerel", new SahteMotor("qwen-yerel", true)]]);

  it("teslimden önce yama yok; teslim kapısında ve kabulden sonra değişiklikler satır satır gelir ve çalışma kopyasıyla aynıdır", async () => {
    const k = await kovanOlustur({ motorlar: motorlar() });
    const proje = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "kovan-fark-akis-")), "taksit-hesap");
    fs.cpSync(ORNEK_PROJE, proje, { recursive: true });
    const fid = await k.ork.yeniFikir("Kalan kuruş", HATA, "is", "deneme", { proje });
    await bekle(k, fid, bekliyor("ajan_sorusu"));
    expect(k.ork.fikirDetayi(fid)).toMatchObject({ fark_acik: false, yama: null });
    expect(() => k.ork.fark(fid)).toThrow(/henüz yama yok/);
    expect((await k.app.inject({ method: "GET", url: `/api/fikirler/${fid}/fark`, headers: HOST })).statusCode).toBe(404);
    expect((await k.app.inject({ method: "GET", url: "/api/fikirler/F-999/fark", headers: HOST })).statusCode).toBe(404);

    k.ork.cevapla(fid, KART);
    await bekle(k, fid, bekliyor("insan"), 60_000);
    const d = k.ork.fikirDetayi(fid);
    expect(d.fark_acik).toBe(true);
    const yanit = await k.app.inject({ method: "GET", url: `/api/fikirler/${fid}/fark`, headers: HOST });
    expect(yanit.statusCode).toBe(200);
    const f = yanit.json() as ReturnType<typeof k.ork.fark>;
    expect(f.dosya).toBe(d.yama!.dosya);
    expect(f.dosyalar.map((x) => `${x.yol} ${x.durum}`)).toEqual(d.yama!.dosyalar.map((x) => `${x.yol} ${x.durum}`));
    expect(f.eklenen).toBeGreaterThan(0);
    expect(f.kesildi).toBe(false);
    // Ekranda görülen satırlar çalışma kopyasındaki dosyanın o satırlarıdır; asıl klasöre dokunulmamıştır
    for (const x of f.dosyalar.filter((y) => y.durum !== "silindi")) {
      const yeni = satirlar(dosya(k, fid, `kod/proje/${x.yol}`));
      const eski = x.durum === "eklendi" ? [] : satirlar(fs.readFileSync(path.join(proje, x.yol), "utf8"));
      expect(uygula(eski, yeni, x), x.yol).toEqual(yeni);
    }
    expect(f.dosyalar.some((x) => x.durum === "degisti" && x.silinen > 0)).toBe(true);

    k.ork.kararVer(fid, "kabul", "");
    await bekle(k, fid, (x) => x.durum === "tamamlandi");
    expect(k.ork.fikirDetayi(fid).fark_acik).toBe(true);
    expect(k.ork.fark(fid).dosyalar.map((x) => x.yol)).toEqual(f.dosyalar.map((x) => x.yol));
  }, 120_000);
});
