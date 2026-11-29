import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let surec;
let port;
let bitti = false;

const bosPort = () => new Promise((coz, ret) => {
  const s = net.createServer();
  s.once("error", ret);
  s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => coz(p)); });
});

async function hazirOlanaKadar(ms = 10_000) {
  const t0 = Date.now();
  for (;;) {
    if (bitti) throw new Error("node sunucu.mjs açılmadan kapandı");
    try { await fetch(`http://127.0.0.1:${port}/merhaba`); return; } catch { /* henüz açılmadı */ }
    if (Date.now() - t0 > ms) throw new Error("Servis 10 saniyede açılmadı");
    await new Promise((r) => setTimeout(r, 100));
  }
}

before(async () => {
  port = await bosPort();
  surec = spawn(process.execPath, ["sunucu.mjs"], { cwd: kok, env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  surec.once("exit", () => { bitti = true; });
  surec.once("error", () => { bitti = true; });
  await hazirOlanaKadar();
});

after(() => { surec?.kill("SIGKILL"); });

test("GET /merhaba varsayılan selamı verir", async () => {
  const r = await fetch(`http://127.0.0.1:${port}/merhaba`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type") ?? "", /application\/json/);
  assert.deepEqual(await r.json(), { mesaj: "Merhaba dünya" });
});

test("ad verilirse adla selamlar", async () => {
  const r = await fetch(`http://127.0.0.1:${port}/merhaba?ad=Ada`);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { mesaj: "Merhaba Ada" });
});

test("bilinmeyen yol 404 döner", async () => {
  const r = await fetch(`http://127.0.0.1:${port}/yok`);
  assert.equal(r.status, 404);
  assert.deepEqual(await r.json(), { hata: "bulunamadı" });
});
