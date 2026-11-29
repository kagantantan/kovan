import assert from "node:assert/strict";
import { test } from "node:test";
import { taksitOzeti } from "../src/ozet.mjs";

test("özet taksit sayısını, ilk ve son taksiti ve toplamı verir", () => {
  assert.deepEqual(taksitOzeti(10000, 3), { adet: 3, taksit: 3333, sonTaksit: 3334, toplam: 10000 });
  assert.deepEqual(taksitOzeti(9000, 3), { adet: 3, taksit: 3000, sonTaksit: 3000, toplam: 9000 });
  assert.deepEqual(taksitOzeti(12345, 1), { adet: 1, taksit: 12345, sonTaksit: 12345, toplam: 12345 });
});

test("geçersiz girdide RangeError çıkar", () => {
  assert.throws(() => taksitOzeti(0, 3), RangeError);
  assert.throws(() => taksitOzeti(9000, 37), RangeError);
});
