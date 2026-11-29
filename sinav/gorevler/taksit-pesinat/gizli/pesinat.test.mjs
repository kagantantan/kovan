import assert from "node:assert/strict";
import { test } from "node:test";
import { taksitPlani } from "../src/taksit.mjs";

test("peşinat toplamdan düşülür, kalan tutar taksitlere bölünür", () => {
  assert.deepEqual(taksitPlani(10000, 3, 1000), [3000, 3000, 3000]);
  assert.deepEqual(taksitPlani(10000, 3, 2000), [2666, 2666, 2668]);
  assert.deepEqual(taksitPlani(10000, 1, 9999), [1]);
});

test("peşinat verilmezse ya da 0 ise davranış değişmez", () => {
  assert.deepEqual(taksitPlani(10000, 3), [3333, 3333, 3334]);
  assert.deepEqual(taksitPlani(10000, 3, 0), [3333, 3333, 3334]);
  assert.deepEqual(taksitPlani(9000, 3), [3000, 3000, 3000]);
});

test("geçersiz peşinat reddedilir", () => {
  assert.throws(() => taksitPlani(10000, 3, -1), RangeError);
  assert.throws(() => taksitPlani(10000, 3, 10000), RangeError);
  assert.throws(() => taksitPlani(10000, 3, 10001), RangeError);
  assert.throws(() => taksitPlani(10000, 3, 10.5), RangeError);
});

test("eski doğrulamalar korunur", () => {
  assert.throws(() => taksitPlani(0, 3), RangeError);
  assert.throws(() => taksitPlani(9000, 0), RangeError);
  assert.throws(() => taksitPlani(9000, 37), RangeError);
});
