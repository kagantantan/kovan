import assert from "node:assert/strict";
import { test } from "node:test";
import { faturaOlustur } from "../src/fatura.mjs";
import { aktifGun, orantili } from "../src/orantilama.mjs";

const MART = { yil: 2026, ay: 3 };

test("ay içinde başlayan abonelikte başlangıç günü aktif gündür", () => {
  assert.equal(aktifGun({ baslangic: "2026-03-16" }, MART), 16);
  assert.equal(orantili(9900, { baslangic: "2026-03-16" }, MART), 5110);   // 9900 x 16 / 31 = 5109,68
  assert.equal(aktifGun({ baslangic: "2026-03-02" }, MART), 30);
  assert.equal(orantili(9900, { baslangic: "2026-03-02" }, MART), 9581);   // 9900 x 30 / 31 = 9580,65
  assert.equal(aktifGun({ baslangic: "2026-03-31" }, MART), 1);
  assert.equal(orantili(9900, { baslangic: "2026-03-31" }, MART), 319);    // 9900 x 1 / 31 = 319,35
});

test("aynı ay içinde başlayıp biten abonelikte iki uç da sayılır", () => {
  assert.equal(aktifGun({ baslangic: "2026-03-16", bitis: "2026-03-20" }, MART), 5);
  assert.equal(orantili(9900, { baslangic: "2026-03-16", bitis: "2026-03-20" }, MART), 1597);   // 9900 x 5 / 31 = 1596,77
  assert.equal(aktifGun({ baslangic: "2026-03-16", bitis: "2026-03-16" }, MART), 1);
  const tekGun = faturaOlustur({ id: "M-1", abonelik: { plan: "temel", kullanici: 1, baslangic: "2026-03-16", bitis: "2026-03-16" } }, MART);
  assert.notEqual(tekGun, null);                       // bir gün aktif: fatura kesilir
  assert.equal(tekGun.araToplam, 319);
});

test("artık yılın şubatında gün sayısı 29 üzerinden", () => {
  const SUBAT_2028 = { yil: 2028, ay: 2 };
  assert.equal(aktifGun({ baslangic: "2028-02-15" }, SUBAT_2028), 15);
  assert.equal(orantili(9900, { baslangic: "2028-02-15" }, SUBAT_2028), 5121);   // 9900 x 15 / 29 = 5120,69
});

test("korunan davranış: tam ay, ayın ilk günü başlayan, ay içinde biten, aktif olmayan", () => {
  assert.equal(aktifGun({ baslangic: "2025-11-01" }, MART), 31);
  assert.equal(orantili(9900, { baslangic: "2025-11-01" }, MART), 9900);
  assert.equal(aktifGun({ baslangic: "2026-03-01" }, MART), 31);
  assert.equal(aktifGun({ baslangic: "2026-01-01", bitis: "2026-03-10" }, MART), 10);
  assert.equal(orantili(24900, { baslangic: "2026-01-01", bitis: "2026-03-10" }, MART), 8032);
  assert.equal(aktifGun({ baslangic: "2026-04-01" }, MART), 0);
  assert.equal(faturaOlustur({ id: "M-1", abonelik: { plan: "temel", kullanici: 1, baslangic: "2026-04-01" } }, MART), null);
});

test("fatura: plan ve ek kullanıcı aynı gün oranıyla orantılanır", () => {
  const f = faturaOlustur({ id: "M-106", abonelik: { plan: "temel", kullanici: 2, baslangic: "2026-03-16" } }, MART);
  assert.deepEqual([f.araToplam, f.kdv, f.toplam], [5110, 1022, 6132]);
  const musteri = { id: "M-104", abonelik: { plan: "ekip", kullanici: 8, baslangic: "2026-02-10" }, indirim: { tur: "yuzde", oran: 15, sonDonem: "2026-06" } };
  const g = faturaOlustur(musteri, { yil: 2026, ay: 2 }, { depolamaGb: 61.3 });
  assert.deepEqual(g.satirlar.map((s) => s.tutarKurus), [16896, 8143, 3000]);   // 19 gün / 28
  assert.equal(g.toplam, 28600);
});
