import assert from "node:assert/strict";
import { test } from "node:test";
import { vadeTarihleri } from "../src/vade.mjs";

test("yıl sonunu geçen vadelerde yıl ilerler", () => {
  assert.deepEqual(vadeTarihleri("2026-11-15", 3), ["2026-11-15", "2026-12-15", "2027-01-15"]);
  assert.deepEqual(vadeTarihleri("2026-12-31", 3), ["2026-12-31", "2027-01-31", "2027-02-28"]);
});

test("bir yıldan uzun plan iki yıl sonunu da geçer", () => {
  const v = vadeTarihleri("2026-10-05", 16);
  assert.equal(v.length, 16);
  assert.equal(v[2], "2026-12-05");
  assert.equal(v[3], "2027-01-05");
  assert.equal(v[15], "2028-01-05");
});

test("ay sonu kuralı korunur", () => {
  assert.deepEqual(vadeTarihleri("2026-01-31", 3), ["2026-01-31", "2026-02-28", "2026-03-31"]);
  assert.deepEqual(vadeTarihleri("2027-12-31", 3), ["2027-12-31", "2028-01-31", "2028-02-29"]);
});
