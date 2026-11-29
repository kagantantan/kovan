import assert from "node:assert/strict";
import { test } from "node:test";
import { kurusaCevir, metneCevir } from "../kurus.mjs";

test("kurusaCevir Türkçe biçimli tutarı kuruşa çevirir", () => {
  assert.equal(kurusaCevir("1.234,56"), 123456);
  assert.equal(kurusaCevir("12"), 1200);
  assert.equal(kurusaCevir("0,5"), 50);
  assert.equal(kurusaCevir("1234,5"), 123450);
  assert.equal(kurusaCevir("1.000.000,00"), 100000000);
  assert.equal(kurusaCevir("0"), 0);
});

test("kurusaCevir geçersiz girdiyi reddeder", () => {
  for (const g of ["", "abc", "1,234", "-1,00", "12a"]) assert.throws(() => kurusaCevir(g), RangeError, JSON.stringify(g));
});

test("metneCevir kuruşu iki haneli, binlik ayraçlı metne çevirir", () => {
  assert.equal(metneCevir(123456), "1.234,56");
  assert.equal(metneCevir(50), "0,50");
  assert.equal(metneCevir(0), "0,00");
  assert.equal(metneCevir(99), "0,99");
  assert.equal(metneCevir(100), "1,00");
  assert.equal(metneCevir(100000000), "1.000.000,00");
});

test("metneCevir geçersiz kuruşu reddeder", () => {
  for (const g of [-1, 1.5, Number.NaN]) assert.throws(() => metneCevir(g), RangeError, String(g));
});

test("gidiş dönüş aynı metni verir", () => {
  assert.equal(metneCevir(kurusaCevir("9.876.543,21")), "9.876.543,21");
});
