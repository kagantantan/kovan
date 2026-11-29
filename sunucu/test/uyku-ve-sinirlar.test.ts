// F-010'dan çıkan üç düzeltme:
//  - Bilgisayar uyurken geçen süre süre sınırına sayılmaz (12 süre aşımının 5'i uykudaydı).
//  - Bitmeyen bir yanıt bütün adımı yemez: istek başına süre ve token sınırı; token sınırında kesilen yanıt kabul edilmez.
//    Düşünen modelde (Qwen3) düşünme ayarla kapatılabilir.
//  - Kapsamı olmayan fikirde Mevzuat (akışta atlanabilir onaycı) fikir açılırken devreden çıkarılabilir.
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ajanDongusu, varsayilanIstekSuresi, yanitTokenSiniri, type BaglantiAyari, type DonguIstegi } from "../src/ajan/dongu.js";
import { ayarlariYukle } from "../src/ayarlar.js";
import type { AjanCagrisi, AjanSonucu, Motor } from "../src/motor.js";
import { UyanikSaat, uyanikZamanlayici } from "../src/uyanik.js";
import { UyumluMotor, VARSAYILAN_EN_FAZLA_TOKEN } from "../src/uyumlu.js";
import { BetikMotor, bekle, bekliyor, geciciKok, kovanOlustur, ORNEK_MINI, SahteMotor } from "./yardimci/ortam.js";

// ------------------------------------------------------------------------------------------
// Gecikmeli yanıt verebilen sahte OpenAI uyumlu sunucu
// ------------------------------------------------------------------------------------------
type Yanit = { gecikme_ms?: number; govde: unknown };
interface Sunucu { adres: string; govdeler: any[]; kapat: () => Promise<void> }
const sunucular: Sunucu[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(sunucular.splice(0).map((s) => s.kapat()));
});

async function sunucu(cevap: (g: any, n: number) => Yanit): Promise<Sunucu> {
  const govdeler: any[] = [];
  const s = http.createServer((req, res) => {
    const parcalar: Buffer[] = [];
    req.on("data", (d) => parcalar.push(d));
    req.on("end", () => {
      if (req.method === "GET") { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ data: [{ id: "qwen-test" }] })); return; }
      const g = JSON.parse(Buffer.concat(parcalar).toString("utf8"));
      govdeler.push(g);
      const y = cevap(g, govdeler.length);
      const gonder = () => { if (!res.destroyed) { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(y.govde)); } };
      res.on("error", () => { /* istemci kesti */ });
      if (y.gecikme_ms) setTimeout(gonder, y.gecikme_ms); else gonder();
    });
  });
  await new Promise<void>((coz) => s.listen(0, "127.0.0.1", coz));
  const r: Sunucu = {
    adres: `http://127.0.0.1:${(s.address() as { port: number }).port}/v1`, govdeler,
    kapat: () => new Promise((coz) => { s.closeAllConnections(); s.close(() => coz()); }),
  };
  sunucular.push(r);
  return r;
}

const yanit = (mesaj: Record<string, unknown>, finish_reason = "stop", gecikme_ms = 0): Yanit =>
  ({ gecikme_ms, govde: { choices: [{ message: { role: "assistant", content: null, ...mesaj }, finish_reason }], usage: { prompt_tokens: 10, completion_tokens: 5 } } });
const cagri = (ad: string, girdi: unknown) => ({ id: `c_${ad}`, type: "function", function: { name: ad, arguments: JSON.stringify(girdi) } });
const gecici = () => fs.mkdtempSync(path.join(os.tmpdir(), "kovan-uyku-"));

function baglanti(adres: string, ek: Partial<BaglantiAyari> = {}): BaglantiAyari {
  return {
    adres, model: "qwen-test", anahtar: null, anahtar_basligi: "Authorization", ek_basliklar: {}, ca: null,
    arac_bicimi: "openai", sicaklik: null, en_fazla_token: null, baglam_token: 32_768, en_fazla_tur: 10, ...ek,
  };
}
const istek = (cwd: string, ek: Partial<DonguIstegi> = {}): DonguIstegi =>
  ({ sistem: "Test ajanı.", sistem_modu: "ekle", istem: "Görevi yap.", araclar: ["Glob"], izinli: [], cwd, sure_sn: 30, ...ek });

/** Date.now'u verilen andan sonra ileri atlatır: uykudan uyanan bir süreç böyle görür. */
function uykuTaklidi(sonra_ms: number, uyku_ms: number) {
  const gercek = Date.now.bind(Date);
  const t0 = gercek();
  vi.spyOn(Date, "now").mockImplementation(() => gercek() + (gercek() - t0 > sonra_ms ? uyku_ms : 0));
}

// ------------------------------------------------------------------------------------------
describe("Uykuyu saymayan süre", () => {
  it("iki bakış arası eşikten uzunsa aradaki süre uyku sayılır; zamanlayıcı yalnızca uyanık süre dolunca çalışır", () => {
    let t = 0;
    const saat = new UyanikSaat({ simdi: () => t, adim_ms: 1_000, esik_ms: 30_000 });
    t += 5_000; saat.bak();
    t += 3_600_000; saat.bak();          // kapak kapandı, bir saat uyudu
    t += 2_000;
    expect(saat.uyanikMs()).toBe(7_000);
    expect(saat.uykuMs()).toBe(3_600_000);
    saat.dur();
  });

  it("zamanlayıcı uykuda geçen saati saymaz, uyandıktan sonra kalan uyanık süreyi bekler", async () => {
    let ofset = 0;
    let calisti = 0;
    const z = uyanikZamanlayici(400, () => { calisti++; }, { simdi: () => Date.now() + ofset, adim_ms: 20 });
    await new Promise((r) => setTimeout(r, 100));
    ofset += 3_600_000;                  // bir saat uyku
    await new Promise((r) => setTimeout(r, 150));
    expect(calisti).toBe(0);             // duvar saatiyle sınır çoktan geçti, uyanık süre geçmedi
    await new Promise((r) => setTimeout(r, 400));
    expect(calisti).toBe(1);
    expect(z.saat.uykuMs()).toBeGreaterThanOrEqual(3_600_000);
  });

  it("ajan döngüsü: istek sürerken bilgisayar bir saat uyusa da süre aşımı olmaz; uyku sonuca yazılır", async () => {
    const s = await sunucu((g, n) => n === 1 ? yanit({ tool_calls: [cagri("Glob", { pattern: "*" })] }, "tool_calls", 400) : yanit({ content: "Bitti." }));
    uykuTaklidi(150, 3_600_000);
    const r = await ajanDongusu(baglanti(s.adres), istek(gecici(), { sure_sn: 5 }));
    expect(r).toMatchObject({ ok: true, metin: "Bitti.", zaman_asimi: false });
    expect(r.uyku_sn).toBeGreaterThanOrEqual(3_599);
    expect(s.govdeler).toHaveLength(2);
  });
});

// ------------------------------------------------------------------------------------------
describe("Bitmeyen yanıt adımı yemez", () => {
  it("varsayılan istek sınırı: adımın yarısı, en az 15 dakika (adım daha kısaysa adımın tamamı)", () => {
    expect(varsayilanIstekSuresi(45 * 60)).toBe(22.5 * 60);
    expect(varsayilanIstekSuresi(20 * 60)).toBe(15 * 60);
    expect(varsayilanIstekSuresi(10 * 60)).toBe(10 * 60);
    expect(varsayilanIstekSuresi(90 * 60)).toBe(45 * 60);
  });

  it("istek başına sınırda kesilen yanıt aynı adımda yeniden denenir", async () => {
    const s = await sunucu((g, n) => yanit({ content: "Tamam." }, "stop", n === 1 ? 3_000 : 0));
    const t0 = Date.now();
    const r = await ajanDongusu(baglanti(s.adres, { istek_sure_sn: 1 }), istek(gecici(), { araclar: [], sure_sn: 20 }));
    expect(r).toMatchObject({ ok: true, metin: "Tamam." });
    expect(s.govdeler).toHaveLength(2);
    expect(Date.now() - t0).toBeLessThan(2_900);   // ilk yanıt beklenmedi
  });

  it("hep sınırda kesiliyorsa üç denemeden sonra durur ve nedenini söyler", async () => {
    const s = await sunucu(() => yanit({ content: "geç" }, "stop", 3_000));
    const r = await ajanDongusu(baglanti(s.adres, { istek_sure_sn: 1 }), istek(gecici(), { araclar: [], sure_sn: 20 }));
    expect(r).toMatchObject({ ok: false, zaman_asimi: false, kalici_hata: false });
    expect(r.hata).toMatch(/^Modelin yanıtı 1 sn içinde 3 kez bitmedi: model bitmeyen bir yanıt üretiyor olabilir/);
    expect(s.govdeler).toHaveLength(3);
  });

  it("adım süresi dolarsa süre aşımı mesajı kesilen yanıtları sayar", async () => {
    const s = await sunucu(() => yanit({ content: "geç" }, "stop", 5_000));
    const r = await ajanDongusu(baglanti(s.adres, { istek_sure_sn: 1 }), istek(gecici(), { araclar: [], sure_sn: 2.5 }));
    expect(r.zaman_asimi).toBe(true);
    expect(r.hata).toMatch(/^Süre sınırı aşıldı \(2\.5 sn\); 2 yanıt istek başına sınırda \(1 sn\) kesildi/);
  });

  it("token sınırı bağlama sığacak kadar gönderilir; sınırda kesilen yanıt yarım belge diye kabul edilmez", async () => {
    expect(yanitTokenSiniri({ en_fazla_token: null, baglam_token: 32_768 }, 1_000)).toBeNull();
    expect(yanitTokenSiniri({ en_fazla_token: 8_192, baglam_token: 32_768 }, 2_600)).toBe(8_192);
    expect(yanitTokenSiniri({ en_fazla_token: 8_192, baglam_token: 8_192 }, 13_000)).toBe(8_192 - 5_000 - 256);   // ~5.000 token istem
    expect(yanitTokenSiniri({ en_fazla_token: 8_192, baglam_token: 8_192 }, 20_800)).toBe(1_024);                // ~8.000 token istem: en az 1024

    const s = await sunucu(() => yanit({ content: "# Analiz\n\nYarım kal" }, "length"));
    const r = await ajanDongusu(baglanti(s.adres, { en_fazla_token: 4_096 }), istek(gecici(), { araclar: [] }));
    expect(s.govdeler[0].max_tokens).toBe(4_096);
    expect(r.ok).toBe(false);
    expect(r.hata).toMatch(/^Yanıt token sınırında kesildi \(4\.096 token, düşünme dahil\)/);
    // Düşünme sınırı yediyse içerik boş gelir; o da aynı nedenle söylenir
    const bos = await sunucu(() => yanit({ content: "", reasoning: "düşünüyorum..." }, "length"));
    expect((await ajanDongusu(baglanti(bos.adres), istek(gecici(), { araclar: [] }))).hata).toMatch(/^Yanıt token sınırında kesildi \(sunucunun sınırı/);
  });

  it("dusunme: false düşünmeyi kapatan alanları gönderir (Ollama ve vLLM); yazılmazsa göndermez", async () => {
    const s = await sunucu(() => yanit({ content: "4" }));
    await ajanDongusu(baglanti(s.adres, { dusunme: false }), istek(gecici(), { araclar: [] }));
    await ajanDongusu(baglanti(s.adres), istek(gecici(), { araclar: [] }));
    expect(s.govdeler[0]).toMatchObject({ reasoning_effort: "none", chat_template_kwargs: { enable_thinking: false } });
    expect(s.govdeler[0].messages[0].content).not.toContain("/no_think");   // Ollama'da işe yaramıyor, düşünmeyi uzatıyor
    expect(s.govdeler[1]).not.toHaveProperty("reasoning_effort");
    expect(s.govdeler[1]).not.toHaveProperty("chat_template_kwargs");
  });

  it("motor: token sınırı varsayılan 8192, null ile kapanır; ayarlar alt sürece geçer", async () => {
    const s = await sunucu(() => yanit({ content: "Tamam." }));
    const cagriDegeri: AjanCagrisi = {
      rol: "analist", asama_id: "analiz", gorev_turu: "uret", sistem: "Analist.", istem: "Yaz.", model: "qwen-test", araclar: [], izinli: [],
      cwd: gecici(), sure_sn: 30, sistem_modu: "degistir", butce_usd: null, sema: null, efor: null,
    };
    const ortak = { tur: "openai" as const, adres: s.adres, model: "qwen-test" };
    expect((await new UyumluMotor("v", ortak).calistir(cagriDegeri)).ok).toBe(true);
    expect((await new UyumluMotor("y", { ...ortak, en_fazla_token: null, dusunme: false, istek_sure_dk: 5 }).calistir(cagriDegeri)).ok).toBe(true);
    expect(s.govdeler[0].max_tokens).toBe(VARSAYILAN_EN_FAZLA_TOKEN);
    expect(s.govdeler[0]).not.toHaveProperty("reasoning_effort");
    expect(s.govdeler[1]).not.toHaveProperty("max_tokens");
    expect(s.govdeler[1].reasoning_effort).toBe("none");
  });

  it("dış ayar: en_fazla_token yazılmazsa varsayılan, 0 ile kapanır; dusunme ve istek_sure_dk okunur; yanlış değer söylenir", () => {
    const kok = geciciKok();
    const yaz = (govde: string) => { const y = path.join(kok, "dis.yaml"); fs.writeFileSync(y, govde); return y; };
    const motor = (govde: string) => ayarlariYukle(kok, yaz(`motorlar:\n  q:\n    tur: openai\n    adres: http://127.0.0.1:1/v1\n    model: m\n${govde}`)).motorlar.q;
    expect(motor("")).not.toHaveProperty("en_fazla_token");
    expect(motor("")).toMatchObject({ dusunme: null, istek_sure_dk: null });
    expect(motor("    en_fazla_token: 0\n")).toMatchObject({ en_fazla_token: null });
    expect(motor("    en_fazla_token: 16384\n    dusunme: false\n    istek_sure_dk: 20\n")).toMatchObject({ en_fazla_token: 16_384, dusunme: false, istek_sure_dk: 20 });
    expect(() => motor("    dusunme: hayir\n")).toThrow(/motorlar\.q\.dusunme true ya da false olmalı/);
    expect(() => motor("    istek_sure_dk: on\n")).toThrow(/motorlar\.q\.istek_sure_dk bir sayı olmalı/);
  });
});

// ------------------------------------------------------------------------------------------
const AKIS = `ad: Kurullu
aciklama: Mevzuat (atlanabilir) ve test analisti onaycılı iki aşama.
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
        atlanabilir: true
      - ad: Test edilebilirlik
        inceleyen: test-analisti
    en_fazla_tur: 1
  - id: tasarim
    ad: Tasarım
    ajan: mimar
    gorev: Tasarımı yaz.
    girdiler: [fikir, analiz]
    cikti: tasarim
    dogrulama:
      - ad: Mevzuat
        inceleyen: mevzuat
        atlanabilir: true
    en_fazla_tur: 1
  - id: kabul
    ad: Kabul
    tur: insan
    soru: Tamam mı?
`;
const ONAY = { metin: "```json\n" + JSON.stringify({ karar: "ONAY", gerekce: "Yeterli.", bulgular: [] }) + "\n```" };

async function kur() {
  const cagrilar: AjanCagrisi[] = [];
  const betik = (c: AjanCagrisi): Partial<AjanSonucu> => {
    cagrilar.push(c);
    return c.gorev_turu === "uret" ? { metin: `# ${c.asama_id}\nKredi hesabı.` } : ONAY;
  };
  const k = await kovanOlustur({ kok: geciciKok({ kurullu: AKIS }), ayar: { ajan_sorulari: false }, motorlar: new Map<string, Motor>([
    ["deneme", new BetikMotor("deneme", betik)], ["claude", new SahteMotor("claude")], ["qwen-yerel", new SahteMotor("qwen-yerel", true)],
  ]) });
  return { k, cagrilar };
}

describe("Mevzuat'ı fikir açılırken devreden çıkarmak", () => {
  it("işaretlenen onaycı hiçbir aşamada çağrılmaz; karar defterine ve adımlara yazılır; yeni sürüme taşınır", async () => {
    const { k, cagrilar } = await kur();
    const fid = await k.ork.yeniFikir("", ORNEK_MINI, "kurullu", "deneme", { kapsam_disi: ["mevzuat", " mevzuat "] });
    expect(k.depo.fikir(fid)).toMatchObject({ kapsam_disi: ["mevzuat"], cikarilanlar: ["mevzuat"] });
    await bekle(k, fid, bekliyor("insan"));

    expect(cagrilar.filter((c) => c.rol === "mevzuat")).toHaveLength(0);
    expect(cagrilar.filter((c) => c.rol === "test-analisti")).toHaveLength(1);
    expect(k.ork.kararlar(fid)).toEqual([expect.objectContaining({
      asama_id: null, baslik: "Onay kurulundan çıkarılan", karar_veren: "insan",
      cevap: "Hayır. Mevzuat ve Uyum bu fikirde kapsam dışı: hiçbir aşamada onayı aranmaz.",
    })]);
    const d = k.ork.fikirDetayi(fid);
    expect(d.adimlar.find((a) => a.ajan_ad === "Kapsam dışı" && a.asama_id === "-")?.ozet).toBe(
      "Mevzuat ve Uyum: senin kararınla bu fikirde baştan devreden çıkarıldı; hiçbir aşamada çağrılmaz.");
    // Üretici bu kararı bağlayıcı kural olarak görür
    expect(cagrilar.find((c) => c.rol === "analist")!.istem).toContain("Mevzuat ve Uyum bu fikirde kapsam dışı");

    k.ork.kararVer(fid, "kabul", "");
    await bekle(k, fid, (f) => f.durum === "tamamlandi");
    const v2 = await k.ork.yeniSurum(fid, "Erken ödeme ekle.");
    expect(k.depo.fikir(v2)).toMatchObject({ kapsam_disi: ["mevzuat"], cikarilanlar: ["mevzuat"] });
    expect(k.ork.kararlar(v2).filter((x) => x.baslik === "Onay kurulundan çıkarılan")).toHaveLength(1);   // taşındı, yinelenmedi
  });

  it("yalnızca akışta atlanabilir onaycı çıkarılabilir; API virgüllü listeyi de alır", async () => {
    const { k } = await kur();
    await expect(k.ork.yeniFikir("", ORNEK_MINI, "kurullu", "deneme", { kapsam_disi: ["test-analisti"] }))
      .rejects.toThrow("'Kurullu' akışında baştan devreden çıkarılamaz: test-analisti. Çıkarılabilenler: Mevzuat ve Uyum (mevzuat).");
    await expect(k.ork.yeniFikir("", ORNEK_MINI, "mini", "deneme", { kapsam_disi: ["mevzuat"] })).rejects.toThrow(/Bu akışta çıkarılabilecek onaycı yok/);

    const r = await k.app.inject({ method: "POST", url: "/api/fikirler", headers: { host: "127.0.0.1:8765" },
      payload: { metin: ORNEK_MINI, profil: "kurullu", motor: "deneme", kapsam_disi: "mevzuat," } });
    expect(r.statusCode).toBe(200);
    expect(k.depo.fikir(r.json().id)!.kapsam_disi).toEqual(["mevzuat"]);
    const yok = await k.app.inject({ method: "POST", url: "/api/fikirler", headers: { host: "127.0.0.1:8765" },
      payload: { metin: ORNEK_MINI, profil: "kurullu", motor: "deneme" } });
    expect(k.depo.fikir(yok.json().id)!.kapsam_disi).toEqual([]);
  });
});
