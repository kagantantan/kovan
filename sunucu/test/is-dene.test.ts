// ci/is-dene.mjs: çalışan bir Kovan'da bir işi baştan sona süren betik. Windows denemesi onu gerçek Windows'ta,
// Baslat.cmd ile açılan Kovan'a karşı koşturur. Burada aynı betik, gerçekten dinleyen bir Kovan'a (deneme motoru)
// karşı koşar: betik ya da sürdüğü API bozulursa önce burada görülür.
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { KOK, kovanOlustur } from "./yardimci/ortam.js";

const BETIK = path.join(KOK, "ci", "is-dene.mjs");
const bosPort = () => new Promise<number>((coz, ret) => {
  const s = net.createServer();
  s.once("error", ret);
  s.listen(0, "127.0.0.1", () => { const { port } = s.address() as net.AddressInfo; s.close(() => coz(port)); });
});
// spawnSync olay döngüsünü kilitler, bu süreçteki Kovan yanıt veremez: betik zaman uyumsuz koşar
const kos = (...args: string[]) => new Promise<{ kod: number | null; cikti: string }>((coz) => {
  const p = spawn(process.execPath, [BETIK, ...args], { env: { ...process.env, GITHUB_ACTIONS: "" } });
  let cikti = "";
  p.stdout.on("data", (d) => { cikti += d; });
  p.stderr.on("data", (d) => { cikti += d; });
  p.on("close", (kod) => coz({ kod, cikti }));
});

describe("ci/is-dene.mjs", () => {
  it("dinleyen bir Kovan'da işi baştan sona sürer: harita, iş kartı, kırmızı test, kod, yama, kabul; klasöre dokunmaz", async () => {
    const port = await bosPort();
    const k = await kovanOlustur({ ayar: { port } });
    await k.app.listen({ host: "127.0.0.1", port });
    const proje = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "kovan-is-dene-test-")), "taksit-hesap");
    fs.cpSync(path.join(KOK, "ornekler", "proje-ornek"), proje, { recursive: true });
    try {
      const { kod, cikti } = await kos(`http://127.0.0.1:${port}/`, proje);
      expect(cikti, cikti).toContain("İş denemesi geçti.");
      expect(cikti).not.toMatch(/^\[XX\]/m);
      expect(kod).toBe(0);
      for (const ad of ["Proje haritası çıktı", "İş teslim kapısına geldi", "Kabul testi önce kırmızı görüldü", "Kod yazılınca bütün testler yeşil",
        "İşin istemine proje haritası girdi", "Yama çıktı", "Teslimde dene: komut geçici kopyada koştu", "İş kabul edildi ve bitti",
        "Verilen klasöre dokunulmadı"]) expect(cikti).toContain(`[OK] ${ad}`);
      // Yamayı uygulama denetimi git ister; yoksa betik bunu söyler ve atlar
      expect(cikti).toMatch(/\[OK\] Yamalı projede testler yeşil|\[--\] git yok/);
      // Bilgi satırı: Node'un klasör kopyası bu makinede çalışıyor (Windows'ta ASCII dışı yolda çöktüğü görüldü)
      expect(cikti).toMatch(/\[--\] Node v[\d.]+ \(\w+\) klasör kopyası \(fs\.cpSync\) Türkçe harfli yolda çalışıyor/);
      // Betik aynı Kovan'da ikinci kez de koşar (harita güncelken yeniden başlatmaz)
      const ikinci = await kos(`http://127.0.0.1:${port}`, proje);
      expect(ikinci.cikti, ikinci.cikti).toContain("harita zaten günceldi");
      expect(ikinci.kod).toBe(0);
    } finally {
      await k.ork.kapat();
      await k.app.close();
    }
  }, 180_000);

  it("Kovan yoksa ya da argüman eksikse anlaşılır biçimde kalır", async () => {
    const kapali = await kos(`http://127.0.0.1:${await bosPort()}`, path.join(KOK, "ornekler", "proje-ornek"));
    expect(kapali.kod).toBe(1);
    expect(kapali.cikti).toContain("[XX] Beklenmeyen hata");
    expect(kapali.cikti).toContain("1 denetim KALDI.");
    const eksik = await kos();
    expect(eksik.kod).toBe(2);
    expect(eksik.cikti).toContain("Kullanım: node ci/is-dene.mjs <adres> <proje klasörü>");
  });
});
