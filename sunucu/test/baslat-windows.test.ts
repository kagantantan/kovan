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

describe(".gitattributes", () => {
  it("Windows başlatıcısı CRLF, bash betikleri LF çıkar", () => {
    const a = fs.readFileSync(path.join(KOK, ".gitattributes"), "utf8");
    expect(a).toMatch(/^\*\.cmd\s+text\s+eol=crlf$/m);
    expect(a).toMatch(/^\*\.sh\s+text\s+eol=lf$/m);
    expect(a).toMatch(/^\*\.command\s+text\s+eol=lf$/m);
  });
});
