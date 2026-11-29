import assert from "node:assert/strict";
import { test } from "node:test";
import { faturaOlustur } from "../src/fatura.mjs";

const SUBAT = { yil: 2026, ay: 2 };
const MART = { yil: 2026, ay: 3 };

test("tam ay, ek kullanım yok: tek satır ve KDV", () => {
  const f = faturaOlustur({ id: "M-101", abonelik: { plan: "temel", kullanici: 3, baslangic: "2025-11-01" } }, SUBAT);
  assert.deepEqual(f.satirlar, [{ aciklama: "Temel planı", tutarKurus: 9900 }]);
  assert.equal(f.indirim, null);
  assert.deepEqual([f.araToplam, f.matrah, f.kdv, f.toplam], [9900, 9900, 1980, 11880]);
});

test("ek kullanıcı ve yüzde indirim", () => {
  const musteri = { id: "M-102", abonelik: { plan: "temel", kullanici: 5, baslangic: "2025-12-15" }, indirim: { tur: "yuzde", oran: 10 } };
  const f = faturaOlustur(musteri, SUBAT);
  assert.deepEqual(f.satirlar.map((s) => s.tutarKurus), [9900, 3000]);
  assert.deepEqual(f.indirim, { etiket: "İndirim (%10)", tutarKurus: 1290 });
  assert.deepEqual([f.araToplam, f.matrah, f.kdv, f.toplam], [12900, 11610, 2322, 13932]);
});

test("depolama aşımında başlanmış her GB ücretlidir", () => {
  const musteri = { id: "M-102", abonelik: { plan: "temel", kullanici: 3, baslangic: "2025-12-15" } };
  const f = faturaOlustur(musteri, MART, { depolamaGb: 10.2 });
  assert.deepEqual(f.satirlar.at(-1), { aciklama: "Depolama aşımı", tutarKurus: 300 });
});

test("sabit indirim son döneminden sonra uygulanmaz", () => {
  const musteri = { id: "M-105", abonelik: { plan: "kurumsal", kullanici: 25, baslangic: "2025-09-01" }, indirim: { tur: "sabit", kurus: 50000, sonDonem: "2026-01" } };
  assert.deepEqual(faturaOlustur(musteri, { yil: 2026, ay: 1 }).indirim, { etiket: "İndirim (sabit)", tutarKurus: 50000 });
  assert.equal(faturaOlustur(musteri, SUBAT).indirim, null);
});

test("dönemde aktif olmayan aboneliğe fatura kesilmez", () => {
  assert.equal(faturaOlustur({ id: "M-106", abonelik: { plan: "temel", kullanici: 2, baslangic: "2026-03-16" } }, SUBAT), null);
});

test("geçersiz kayıt reddedilir", () => {
  assert.throws(() => faturaOlustur({ id: "M-1", abonelik: { plan: "yok", kullanici: 1, baslangic: "2026-01-01" } }, SUBAT), RangeError);
  assert.throws(() => faturaOlustur({ id: "M-1", abonelik: { plan: "temel", kullanici: 0, baslangic: "2026-01-01" } }, SUBAT), RangeError);
  assert.throws(() => faturaOlustur({ id: "M-1", abonelik: { plan: "temel", kullanici: 1, baslangic: "2026-02-30" } }, SUBAT), RangeError);
});
