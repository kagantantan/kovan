import assert from "node:assert/strict";
import { test } from "node:test";
import { taksitPlani } from "../src/taksit.mjs";

test("taksitlerin toplamı tutara eşittir", () => {
  for (const [tutar, adet] of [[10000, 3], [10001, 7], [99999, 36], [1, 1], [5, 3], [123457, 12]]) {
    const plan = taksitPlani(tutar, adet);
    assert.equal(plan.length, adet);
    assert.equal(plan.reduce((a, b) => a + b, 0), tutar, `${tutar} / ${adet}`);
  }
});

test("kalan kuruş son taksite eklenir", () => {
  assert.deepEqual(taksitPlani(10000, 3), [3333, 3333, 3334]);
  assert.deepEqual(taksitPlani(10001, 7), [1428, 1428, 1428, 1428, 1428, 1428, 1433]);
});

test("tam bölünen tutarlarda sonuç değişmez", () => {
  assert.deepEqual(taksitPlani(9000, 3), [3000, 3000, 3000]);
  assert.deepEqual(taksitPlani(12345, 1), [12345]);
});

test("geçersiz girdiler reddedilir", () => {
  assert.throws(() => taksitPlani(0, 3), RangeError);
  assert.throws(() => taksitPlani(9000, 0), RangeError);
  assert.throws(() => taksitPlani(9000, 37), RangeError);
  assert.throws(() => taksitPlani(90.5, 3), RangeError);
});
