import assert from "node:assert/strict";
import { test } from "node:test";
import { aktifGun, orantili } from "../src/orantilama.mjs";

const MART = { yil: 2026, ay: 3 };

test("tam ayda ücretin tamamı alınır", () => {
  const abonelik = { baslangic: "2025-11-01" };
  assert.equal(aktifGun(abonelik, MART), 31);
  assert.equal(orantili(9900, abonelik, MART), 9900);
});

test("ay içinde biten abonelikte bitiş günü dahildir", () => {
  const abonelik = { baslangic: "2026-01-01", bitis: "2026-03-10" };
  assert.equal(aktifGun(abonelik, MART), 10);
  assert.equal(orantili(24900, abonelik, MART), 8032);   // 24900 x 10 / 31 = 8032,26
});

test("ay içinde başlayan abonelikte başlangıç gününden sonrası sayılır", () => {
  const abonelik = { baslangic: "2026-03-16" };
  assert.equal(aktifGun(abonelik, MART), 15);            // 31 - 16
  assert.equal(orantili(9900, abonelik, MART), 4790);    // 9900 x 15 / 31 = 4790,32
});

test("dönemde aktif olmayan abonelikte gün sayısı sıfırdır", () => {
  assert.equal(aktifGun({ baslangic: "2026-04-01" }, MART), 0);
  assert.equal(aktifGun({ baslangic: "2025-01-01", bitis: "2026-02-28" }, MART), 0);
});
