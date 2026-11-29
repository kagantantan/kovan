// Onay kurulunun gereksiz yere durdurmaması:
//  - Yalnızca ÖNEMLİ bulgu aşamayı durdurur; KÜÇÜK bulgular not olarak kayda geçer ve sonraki ajana gider.
//  - Kapsamı yoksa atlanabilen onaycı (Mevzuat) tur sınırında projenin sahibince bu fikirde devreden çıkarılabilir.
import fs from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import type { AjanCagrisi, AjanSonucu, Motor } from "../src/motor.js";
import { bulguOnemi, engelVar, onayciBolumleriniCikar } from "../src/orkestrator.js";
import { BetikMotor, bekle, bekliyor, dosya, geciciKok, kovanOlustur, ORNEK_MINI, SahteMotor } from "./yardimci/ortam.js";

type Betik = (c: AjanCagrisi) => Partial<AjanSonucu> | null;
const motorlar = (betik: Betik) => new Map<string, Motor>([
  ["deneme", new BetikMotor("deneme", betik)], ["claude", new SahteMotor("claude")], ["qwen-yerel", new SahteMotor("qwen-yerel", true)],
]);
const karar = (k: Record<string, unknown>) => ({ metin: "```json\n" + JSON.stringify(k) + "\n```" });
const ONAY = { karar: "ONAY", gerekce: "Yeterli.", bulgular: [] };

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

async function kur(betik: Betik) {
  const cagrilar: AjanCagrisi[] = [];
  const k = await kovanOlustur({ kok: geciciKok({ kurullu: AKIS }), motorlar: motorlar((c) => {
    cagrilar.push(c);
    if (c.gorev_turu === "uret") return { metin: `# ${c.asama_id}\nKredi hesabı.` };
    return betik(c);
  }), ayar: { ajan_sorulari: false } });
  const fid = await k.ork.yeniFikir("", ORNEK_MINI, "kurullu", "deneme");
  return { k, fid, cagrilar, uretimler: (rol: string) => cagrilar.filter((c) => c.gorev_turu === "uret" && c.rol === rol) };
}

describe("Bulgunun önemi", () => {
  it("önek okunur; öneksiz bulgu önemli sayılır", () => {
    expect(bulguOnemi("KÜÇÜK: Başlık eksik.")).toEqual({ onem: "kucuk", onekli: true, metin: "Başlık eksik." });
    expect(bulguOnemi("[küçük] - Örnek yok")).toMatchObject({ onem: "kucuk", metin: "Örnek yok" });
    expect(bulguOnemi("Kucuk: ifade")).toMatchObject({ onem: "kucuk" });
    expect(bulguOnemi("ÖNEMLİ: Kabul kriteri karşılanmıyor.")).toEqual({ onem: "onemli", onekli: true, metin: "Kabul kriteri karşılanmıyor." });
    expect(bulguOnemi("ONEMLI: x")).toMatchObject({ onem: "onemli", onekli: true });
    expect(bulguOnemi("Rıza metni yok.")).toEqual({ onem: "onemli", onekli: false, metin: "Rıza metni yok." });
    expect(bulguOnemi("Not: küçük bir şey")).toMatchObject({ onem: "onemli", onekli: false });
  });
});

describe("Yalnızca önemli bulgu durdurur", () => {
  it("bütün bulgular KÜÇÜK ise aşama geçer; notlar kayda geçer ve belgeyi girdi alan ajana gider", async () => {
    const { k, fid, uretimler } = await kur((c) => {
      if (c.rol === "test-analisti" && c.asama_id === "analiz") {
        return karar({ karar: "DUZELT", gerekce: "Birkaç ufak eksik.", bulgular: ["KÜÇÜK: Örnek tablo yok.", "KÜÇÜK: Terim sözlüğü kısa."] });
      }
      return karar(ONAY);
    });
    await bekle(k, fid, bekliyor("insan"));

    expect(uretimler("analist")).toHaveLength(1);   // ikinci tur yok
    const d = k.ork.fikirDetayi(fid);
    const inceleme = d.adimlar.find((a) => a.tip === "inceleme" && a.ajan === "test-analisti")!;
    expect(inceleme.durum).toBe("onay");
    expect(inceleme.ozet).toBe("Küçük notlarla onay · 2 küçük not · Birkaç ufak eksik.");
    expect(dosya(k, fid, inceleme.dosya!)).toContain("bulguların hepsi KÜÇÜK");
    const not = d.adimlar.find((a) => a.ajan_ad === "İyileştirme notları")!;
    expect(not).toMatchObject({ asama_id: "analiz", durum: "not" });
    expect(not.ozet).toContain("Test Analisti: Örnek tablo yok.");
    // Analizi girdi alan Tasarım aşaması notları görür
    const tasarim = uretimler("mimar")[0].istem;
    expect(tasarim).toContain("## Girdilere dair notlar (engellemez)");
    expect(tasarim).toContain("- analiz (Test Analisti): Terim sözlüğü kısa.");
  });

  it("önemli bulgu varsa durur; küçükler de üreticiye gider, öneksiz bulgu önemli sayılır", async () => {
    const { k, fid, uretimler } = await kur((c) => {
      if (c.rol !== "test-analisti" || c.asama_id !== "analiz") return karar(ONAY);
      return karar({ karar: "DUZELT", gerekce: "Kriter eksik.", bulgular: ["ÖNEMLİ: K2 kabul kriteri ölçülemiyor.", "KÜÇÜK: Örnek yok.", "Sınır değerleri yok."] });
    });
    const f = await bekle(k, fid, bekliyor("tur_siniri"));
    expect(f.bekleme!.baslik).toBe("Onay kurulu ikna olmadı");
    expect(f.bekleme!.detay).toContain("- ÖNEMLİ: K2 kabul kriteri ölçülemiyor.\n- KÜÇÜK: Örnek yok.\n- Sınır değerleri yok.");
    expect(uretimler("analist")).toHaveLength(1);
  });

  it("ONAY'daki KÜÇÜK notlar aynı aşamanın sonraki turuna iyileştirme önerisi olarak gider", async () => {
    let tur = 0;
    const { k, fid, uretimler } = await kur((c) => {
      if (c.asama_id !== "analiz") return karar(ONAY);
      if (c.rol === "mevzuat") return karar({ karar: "ONAY", gerekce: "Uygun.", bulgular: ["KÜÇÜK: Saklama süresi belirtilmemiş.", "Belge düzgün."] });
      return karar(++tur === 1 ? { karar: "DUZELT", gerekce: "Eksik.", bulgular: ["ÖNEMLİ: Hata senaryosu yok."] } : ONAY);
    });
    const f = await bekle(k, fid, bekliyor("tur_siniri"));
    k.ork.kararVer(fid, "bir_tur_daha");
    await bekle(k, fid, bekliyor("insan"));
    expect(f.bekleme!.detay).not.toContain("Saklama süresi");   // not, engel değil
    const ikinci = uretimler("analist")[1].istem;
    expect(ikinci).toContain("## İyileştirme önerileri (engellemez)\nOnay kurulu bunları küçük buldu");
    expect(ikinci).toContain("- Mevzuat ve Uyum: Saklama süresi belirtilmemiş.");
    expect(ikinci).not.toContain("Belge düzgün.");               // ONAY'daki öneksiz satır not sayılmaz
  });
});

describe("Onaycıyı bu fikirde devreden çıkarmak", () => {
  it("tek engel atlanabilir onaycıysa: çıkarılır, üretim tekrarlanmadan aşama geçer, sonraki aşamada çağrılmaz", async () => {
    const { k, fid, cagrilar, uretimler } = await kur((c) => (c.rol === "mevzuat"
      ? karar({ karar: "DUZELT", gerekce: "Rıza metni eksik.", bulgular: ["ÖNEMLİ: Açık rıza metni yok."] }) : karar(ONAY)));
    const f = await bekle(k, fid, bekliyor("tur_siniri"));
    expect(f.bekleme!.cikarilabilir).toEqual(["mevzuat"]);
    expect(f.bekleme!.secenekler.map((s) => [s.anahtar, s.etiket, s.onerilen])).toEqual([
      ["bir_tur_daha", "Bir tur daha", true], ["onayci_cikar", "Bu fikirde devreden çıkar: Mevzuat ve Uyum", false],
      ["devam", "Olduğu gibi kabul et", false], ["durdur", "Durdur", false],
    ]);

    k.ork.kararVer(fid, "onayci_cikar", "Bu işte kişisel veri yok.");
    await bekle(k, fid, bekliyor("insan"));

    expect(uretimler("analist")).toHaveLength(1);
    expect(cagrilar.filter((c) => c.gorev_turu === "inceleme" && c.rol === "mevzuat").map((c) => c.asama_id)).toEqual(["analiz"]);
    expect(cagrilar.filter((c) => c.gorev_turu === "inceleme" && c.rol === "test-analisti")).toHaveLength(1);   // onayı korundu
    const fk = k.depo.fikir(fid)!;
    expect(fk.kapsam_disi).toEqual(["mevzuat"]);
    expect(fk.cikarilanlar).toEqual(["mevzuat"]);
    expect(k.ork.kararlar(fid).find((x) => x.baslik === "Onay kurulundan çıkarılan")).toMatchObject({
      cevap: "Hayır. Mevzuat ve Uyum bu fikirde kapsam dışı: onayı aranmaz, önceki düzeltme istekleri bağlayıcı değildir.", karar_veren: "insan",
    });
    expect(uretimler("mimar")[0].istem).toContain("### Onay kurulundan çıkarılan");
    const d = k.ork.fikirDetayi(fid);
    expect(d.adimlar.filter((a) => a.ajan_ad === "Kapsam dışı").map((a) => [a.asama_id, a.ozet])).toEqual([
      ["analiz", "Mevzuat ve Uyum: senin kararınla bu fikirde devreden çıkarıldı; sonraki aşamalarda çağrılmaz."],
      ["tasarim", "Mevzuat ve Uyum: senin kararınla bu fikirde devreden çıkarıldı; onayı aranmıyor."],
    ]);
    for (const id of ["analiz", "tasarim"]) {
      expect(d.asamalar.find((a) => a.id === id)!.onaylar.find((r) => r.ad.endsWith("Mevzuat ve Uyum"))!.durum).toBe("atlandi");
    }
  });

  it("başka engel de varsa: onaycının bölümü düşer, kalan bulgularla yeni tur açılır", async () => {
    let analistTuru = 0;
    const { k, fid, uretimler } = await kur((c) => {
      if (c.rol === "mevzuat") return karar({ karar: "DUZELT", gerekce: "Rıza.", bulgular: ["ÖNEMLİ: Açık rıza metni yok."] });
      if (c.rol === "test-analisti" && c.asama_id === "analiz") {
        return karar(++analistTuru === 1 ? { karar: "DUZELT", gerekce: "Kriter.", bulgular: ["ÖNEMLİ: K2 ölçülemiyor."] } : ONAY);
      }
      return karar(ONAY);
    });
    await bekle(k, fid, bekliyor("tur_siniri"));
    k.ork.kararVer(fid, "onayci_cikar");
    await bekle(k, fid, bekliyor("insan"));

    const ikinci = uretimler("analist")[1].istem;
    expect(ikinci).toContain("### Test edilebilirlik (Test Analisti): DÜZELT");
    expect(ikinci).not.toContain("Açık rıza metni yok");
  });

  it("atlanabilir olmayan onaycı için seçenek görünmez; elle de seçilemez", async () => {
    const { k, fid } = await kur((c) => (c.rol === "test-analisti"
      ? karar({ karar: "DUZELT", gerekce: "Kriter.", bulgular: ["ÖNEMLİ: K2 ölçülemiyor."] }) : karar(ONAY)));
    const f = await bekle(k, fid, bekliyor("tur_siniri"));
    expect(f.bekleme!.secenekler.map((s) => s.anahtar)).toEqual(["bir_tur_daha", "devam", "durdur"]);
    expect(f.bekleme!.cikarilabilir).toBeUndefined();
    expect(() => k.ork.kararVer(fid, "onayci_cikar")).toThrow(/geçersiz seçim/);
  });

  it("hazır akışlarda yalnızca Mevzuat atlanabilir", () => {
    const klasor = path.resolve(import.meta.dirname, "../../akislar");
    const atlanabilir = new Set<string>();
    const tara = (asamalar: { dogrulama?: { inceleyen?: string; atlanabilir?: boolean }[]; adimlar?: unknown[] }[]) => {
      for (const a of asamalar ?? []) {
        for (const v of a.dogrulama ?? []) if (v.atlanabilir) atlanabilir.add(String(v.inceleyen));
        tara((a.adimlar ?? []) as typeof asamalar);
      }
    };
    for (const ad of fs.readdirSync(klasor).filter((x) => x.endsWith(".yaml"))) tara(parse(fs.readFileSync(path.join(klasor, ad), "utf8")).asamalar);
    expect([...atlanabilir]).toEqual(["mevzuat"]);
  });
});

describe("Geri bildirim yardımcıları", () => {
  it("engel başlıklarını tanır; onaycının bölümünü çıkarır", () => {
    const gb = "### Mevzuat (Mevzuat ve Uyum): DÜZELT\nGerekçe: x\n- a\n\n### Test edilebilirlik (Test Analisti): DÜZELT\nGerekçe: y\n- b\n\n### İnsanın notu\nnot";
    const kalan = onayciBolumleriniCikar(gb, ["Mevzuat ve Uyum"]);
    expect(kalan).toBe("### Test edilebilirlik (Test Analisti): DÜZELT\nGerekçe: y\n- b\n\n### İnsanın notu\nnot");
    expect(engelVar(kalan)).toBe(true);
    expect(engelVar(onayciBolumleriniCikar(gb, ["Mevzuat ve Uyum", "Test Analisti"]))).toBe(false);
    expect(engelVar("### Sınır ihlali\nfrontend/x")).toBe(true);
    expect(engelVar("### Altyapı: KIRMIZI\nKomut: `x`")).toBe(true);
  });
});
