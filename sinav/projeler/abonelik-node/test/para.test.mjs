import assert from "node:assert/strict";
import { test } from "node:test";
import { bolYuvarla, paraYaz, yuzde } from "../src/para.mjs";

test("bölme yarım yukarı yuvarlanır", () => {
  assert.equal(bolYuvarla(10, 4), 3);    // 2,5 -> 3
  assert.equal(bolYuvarla(9, 4), 2);     // 2,25 -> 2
  assert.equal(bolYuvarla(11, 4), 3);    // 2,75 -> 3
  assert.equal(bolYuvarla(0, 7), 0);
});

test("yüzde kuruşa yuvarlanır", () => {
  assert.equal(yuzde(12900, 10), 1290);
  assert.equal(yuzde(333, 50), 167);     // 166,5 -> 167
  assert.throws(() => yuzde(1000, 101), RangeError);
});

test("tutar nokta ondalıklı yazılır", () => {
  assert.equal(paraYaz(9900), "99.00");
  assert.equal(paraYaz(5), "0.05");
  assert.equal(paraYaz(-1290), "-12.90");
});
