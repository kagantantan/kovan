// Windows başlatıcısı (Baslat.cmd): cmd.exe burada yok; dosyanın biçimini, etiketlerini ve içindeki node -e parçalarını sınar.
// Parçalar gerçekten koşturulur (paket damgası, arayüz derleme kararı, "zaten çalışıyor" denetimi).
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { KOK } from "./yardimci/ortam.js";

const ham = fs.readFileSync(path.join(KOK, "Baslat.cmd"));
const metin = ham.toString("utf8");
const satirlar = metin.split("\r\n");
const parcalar = [...metin.matchAll(/node -e "([^"]*)"/g)].map((m) => m[1]);
const parca = (icinde: string) => {
  const p = parcalar.find((x) => x.includes(icinde));
  if (!p) throw new Error(`Baslat.cmd'de "${icinde}" geçen node -e parçası yok`);
  return p;
};
/** İçinde bu metin geçen ilk satırın sırası; yoksa hata (sıra karşılaştırmaları sessizce -1 ile geçmesin). */
const sira = (icinde: string) => {
  const i = satirlar.findIndex((s) => s.includes(icinde));
  if (i < 0) throw new Error(`Baslat.cmd'de "${icinde}" geçen satır yok`);
  return i;
};
const gecici = () => fs.mkdtempSync(path.join(os.tmpdir(), "kovan-baslat-test-"));
const kos = (kod: string, cwd: string, ...args: string[]) => spawnSync(process.execPath, ["-e", kod, ...args], { cwd, encoding: "utf8" }).status;
const zaman = (yol: string, sn: number) => fs.utimesSync(yol, sn, sn);

describe("Baslat.cmd", () => {
  it("CRLF, BOM'suz; kod sayfası değişmeden önceki satırlar ASCII", () => {
    expect(ham.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))).toBe(false);
    expect(metin.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    const chcp = satirlar.findIndex((s) => s.startsWith("chcp 65001"));
    expect(chcp).toBeGreaterThan(0);
    for (const s of satirlar.slice(0, chcp)) expect(s).toMatch(/^[\x20-\x7e]*$/);
  });

  it("gidilen her etiket var; rem satırlarında % yok; her satırda çift tırnaklar dengeli", () => {
    const etiketler = new Set(satirlar.filter((s) => s.startsWith(":")).map((s) => s.slice(1).trim().toLowerCase()));
    const gidilen = [...metin.matchAll(/goto\s+:?(\w+)/gi)].map((m) => m[1].toLowerCase());
    expect(gidilen.length).toBeGreaterThan(5);
    for (const g of gidilen) expect(etiketler, g).toContain(g);
    for (const s of satirlar) {
      if (/^\s*rem\b/i.test(s)) expect(s, s).not.toContain("%");
      expect((s.match(/"/g) ?? []).length % 2, s).toBe(0);
    }
  });

  it("node -e parçaları derlenir; içlerinde cmd'nin açacağı % ve ! yok", () => {
    expect(parcalar.length).toBeGreaterThanOrEqual(6);
    for (const p of parcalar) {
      expect(() => new vm.Script(p), p).not.toThrow();
      expect(p).not.toMatch(/[%!]/);
    }
  });

  it("Node sürüm denetimi bu Node'u kabul eder", () => {
    expect(kos(parca("process.versions.node"), KOK)).toBe(0);
  });

  it("paketler: damga yoksa, başka işletim sisteminden geldiyse ya da package.json yeniyse yeniden kurulur", () => {
    const d = gecici();
    const denetim = parca("readFileSync(m");
    const damgala = parca("writeFileSync('node_modules/.kovan-kurulum'");
    fs.writeFileSync(path.join(d, "package.json"), "{}");
    fs.writeFileSync(path.join(d, "package-lock.json"), "{}");
    zaman(path.join(d, "package.json"), 1_000);
    zaman(path.join(d, "package-lock.json"), 1_000);
    expect(kos(denetim, d)).toBe(1);                       // node_modules yok

    fs.mkdirSync(path.join(d, "node_modules"));
    fs.writeFileSync(path.join(d, "node_modules", ".kovan-kurulum"), "");   // Mac'teki Baslat.command'in boş damgası
    expect(kos(denetim, d)).toBe(1);

    expect(kos(damgala, d)).toBe(0);
    expect(fs.readFileSync(path.join(d, "node_modules", ".kovan-kurulum"), "utf8")).toBe(`${process.platform}-${process.arch}`);
    expect(kos(denetim, d)).toBe(0);

    fs.writeFileSync(path.join(d, "node_modules", ".kovan-kurulum"), "win32-x64-baska");
    expect(kos(denetim, d)).toBe(1);
    expect(kos(damgala, d)).toBe(0);

    zaman(path.join(d, "node_modules", ".kovan-kurulum"), 2_000);
    zaman(path.join(d, "package-lock.json"), 3_000);       // kilit değişti
    expect(kos(denetim, d)).toBe(1);
  });

  it("arayüz: dist yoksa ya da kaynak derlemeden yeniyse derlenir", () => {
    const d = gecici();
    const denetim = parca("arayuz/dist/index.html");
    fs.mkdirSync(path.join(d, "arayuz", "src", "bilesenler"), { recursive: true });
    const kaynak = path.join(d, "arayuz", "src", "bilesenler", "A.tsx");
    fs.writeFileSync(kaynak, "");
    zaman(kaynak, 1_000);
    expect(kos(denetim, d)).toBe(1);                       // derlenmemiş

    fs.mkdirSync(path.join(d, "arayuz", "dist"));
    const dist = path.join(d, "arayuz", "dist", "index.html");
    fs.writeFileSync(dist, "");
    zaman(dist, 2_000);
    expect(kos(denetim, d)).toBe(0);

    zaman(kaynak, 3_000);
    expect(kos(denetim, d)).toBe(1);
  });

  it("çıkış kodu sıfırla karşılaştırılır: npm'in eksi kodu 'errorlevel 1' sınamasından kaçar", () => {
    expect(metin).not.toMatch(/if\s+(not\s+)?errorlevel\s+\d/i);
    expect((metin.match(/if not "%errorlevel%"=="0"/g) ?? []).length).toBeGreaterThanOrEqual(4);
  });

  it("zip açılmadan ya da klasöre geçilemeden çalıştırılırsa Node'a bakmadan mesaj verir", () => {
    const node = sira("where node");
    expect(sira("goto klasor_yok")).toBeLessThan(node);
    expect(sira('if not exist "package.json" goto proje_yok')).toBeLessThan(node);
    expect(metin).toContain("Proje dosyaları bu dosyanın yanında değil");
    expect(metin).toContain("Proje klasörüne geçilemedi");
  });

  it("hazirla: kurar ve derler, Kovan'ı açmaz; hata olursa beklemez", () => {
    expect(sira('if /i "%~1"=="hazirla" set "HAZIRLA=1"')).toBeGreaterThan(0);
    const cikis = sira("if defined HAZIRLA goto hazir");
    expect(cikis).toBeGreaterThan(sira(":arayuz_tamam") - 1);
    expect(cikis).toBeLessThan(sira("/api/durum"));
    expect(cikis).toBeLessThan(sira("sunucu\\src\\index.ts %*"));
    expect(satirlar).toContain("if not defined HAZIRLA pause");
    expect(satirlar.filter((s) => /(^|\s)pause$/.test(s) && !s.includes("HAZIRLA")).every((s) => satirlar.indexOf(s) > cikis)).toBe(true);
  });

  it("tarayıcıyı açan iki satır da KOVAN_TARAYICI_ACMA ile kapanır", () => {
    const acan = satirlar.filter((s) => /\bstart ""/.test(s));
    expect(acan.length).toBe(2);
    for (const s of acan) expect(s.startsWith("if not defined KOVAN_TARAYICI_ACMA "), s).toBe(true);
  });

  it("'zaten çalışıyor' denetimi: sunucu varsa 0, yoksa 1", async () => {
    const denetim = parca("/api/durum').then(()=>process.exit(0)");
    const sunucu = http.createServer((_, yanit) => yanit.end("{}"));
    await new Promise<void>((coz) => sunucu.listen(0, "127.0.0.1", coz));
    const adres = `http://127.0.0.1:${(sunucu.address() as AddressInfo).port}`;
    // spawnSync olay döngüsünü kilitler, sunucu yanıt veremez: alt süreç zaman uyumsuz koşar
    const durum = (u: string) => new Promise<number | null>((coz) => spawn(process.execPath, ["-e", denetim, u]).on("close", coz));
    expect(await durum(adres)).toBe(0);
    await new Promise((coz) => sunucu.close(coz));
    expect(await durum(adres)).toBe(1);
  });
});

// Betik burada koşmaz (cmd.exe ve Windows ister); başlatıcıyla uyumu sınanır: gerçek koşu GitHub'ın Windows makinesinde.
describe("Windows'ta otomatik deneme (ci/windows-baslat-test.ps1)", () => {
  const betik = fs.readFileSync(path.join(KOK, "ci", "windows-baslat-test.ps1"), "utf8");

  it("betik ASCII; çıktıda aradığı her parça Baslat.cmd'de geçer", () => {
    expect(betik).toMatch(/^[\x09\x0a\x20-\x7e]*$/);
    const aranan = [...betik.matchAll(/\.cikti -c?(?:not)?match '([^']+)'/g)].map((m) => m[1].replace(/\\(.)/g, "$1"));
    expect(aranan.length).toBeGreaterThanOrEqual(6);
    for (const a of aranan) expect(metin, a).toContain(a);
  });

  it("başlatıcının bildiği kipleri ve ortam değişkenlerini kullanır; arayüzün kökünü tanır", () => {
    expect(betik).toContain("'Baslat.cmd hazirla'");
    expect(betik).toContain("Baslat.cmd --deneme");
    // Açık Kovan'da işi baştan sona süren betik (kendi testi: is-dene.test.ts)
    expect(betik).toContain('& node "$kovan\\ci\\is-dene.mjs" $adres');
    expect(fs.existsSync(path.join(KOK, "ci", "is-dene.mjs"))).toBe(true);
    for (const d of ["KOVAN_TARAYICI_ACMA", "KOVAN_PORT"]) {
      expect(betik).toContain(`$env:${d} =`);
      expect(metin).toContain(d);
    }
    const kok = /id="([a-z]+)"/.exec(betik)?.[1];
    expect(fs.readFileSync(path.join(KOK, "arayuz", "index.html"), "utf8")).toContain(`<div id="${kok}">`);
  });

  it("iş akışı betiği Windows'ta koşturur: yalnızca okuma izni, sır yok", () => {
    const akis = fs.readFileSync(path.join(KOK, ".github", "workflows", "windows-baslat.yml"), "utf8");
    expect(akis).toMatch(/runs-on: windows-latest/);
    expect(akis).toContain("run: ./ci/windows-baslat-test.ps1");
    expect(akis).toMatch(/^permissions:\n {2}contents: read$/m);
    expect(akis).not.toMatch(/secrets\.|write/);
  });
});

// GitHub'ın Windows makinesinde görüldü (Node 22.23): filtresiz fs.cpSync(..., { recursive: true }) Türkçe harfli yolda Node'u
// çökertiyor (çıkış kodu 0xC0000409, hata mesajı yok). Filtreli kopya (denemeKopyasiAl) ve tek dosyalık kopyalar orada çalıştı.
describe("Windows tuzağı: filtresiz klasör kopyası", () => {
  const tsDosyalari = (klasor: string): string[] => fs.readdirSync(klasor, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? tsDosyalari(path.join(klasor, e.name)) : e.name.endsWith(".ts") ? [path.join(klasor, e.name)] : []);
  /** Dosyadaki her cpSync çağrısının metni: tek satırsa o satır, çok satırlıysa seçeneklerin başı. */
  const cagrilar = (metni: string) => [...metni.matchAll(/\bcpSync\(/g)].map((m) => {
    const satirSonu = metni.indexOf("\n", m.index);
    const satir = metni.slice(m.index, satirSonu < 0 ? undefined : satirSonu);
    return satir.trimEnd().endsWith(";") ? satir : metni.slice(m.index, m.index + 300);
  });

  it("sunucu kodunda recursive cpSync yalnızca filtreyle kullanılır", () => {
    const bulunan = tsDosyalari(path.join(KOK, "sunucu", "src")).flatMap((d) => cagrilar(fs.readFileSync(d, "utf8")).map((c) => ({ d: path.relative(KOK, d), c })));
    expect(bulunan.length).toBeGreaterThanOrEqual(5);
    const klasorKopyasi = bulunan.filter((x) => /recursive:\s*true/.test(x.c));
    expect(klasorKopyasi.map((x) => x.d)).toEqual(["sunucu/src/proje.ts"]);
    for (const x of klasorKopyasi) expect(x.c, x.d).toMatch(/filter:/);
  });

  it("denetim filtresiz klasör kopyasını yakalar, tek dosyalık ve filtreli kopyayı geçirir", () => {
    const [filtresiz, tekDosya, filtreli] = cagrilar([
      "fs.cpSync(a, b, { recursive: true });",
      "fs.cpSync(a, b, { verbatimSymlinks: true });",
      "fs.cpSync(a, b, {\n  recursive: true, verbatimSymlinks: true,\n  filter: (s) => true,\n});",
    ].join("\n"));
    expect(/recursive:\s*true/.test(filtresiz) && !/filter:/.test(filtresiz)).toBe(true);
    expect(/recursive:\s*true/.test(tekDosya)).toBe(false);
    expect(/recursive:\s*true/.test(filtreli) && /filter:/.test(filtreli)).toBe(true);
  });
});

describe(".gitattributes", () => {
  it("Windows başlatıcısı CRLF, bash betikleri LF çıkar", () => {
    const a = fs.readFileSync(path.join(KOK, ".gitattributes"), "utf8");
    expect(a).toMatch(/^\*\.cmd\s+text\s+eol=crlf$/m);
    expect(a).toMatch(/^\*\.sh\s+text\s+eol=lf$/m);
    expect(a).toMatch(/^\*\.command\s+text\s+eol=lf$/m);
  });
});
