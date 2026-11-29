import assert from "node:assert/strict";
import { test } from "node:test";
import { faturaMetni } from "../src/bicim.mjs";
import { csvSatiri } from "../src/disaAktar.mjs";
import { faturaOlustur } from "../src/fatura.mjs";

const MART = { yil: 2026, ay: 3 };
const fatura = (abonelik, indirim, donem = MART, kullanim = {}) => faturaOlustur({ id: "M-900", abonelik, ...(indirim ? { indirim } : {}) }, donem, kullanim);
const ozet = (f) => [f.araToplam, f.matrah, f.kdv, f.toplam];

test("KDV matrah üzerinden bir kez hesaplanır: satır satır hesapta 1 kuruş fazla çıkan faturalar", () => {
  // satırlar 5110 + 774, indirim 412: matrah 5472 x %20 = 1094,4
  assert.deepEqual(ozet(fatura({ plan: "temel", kullanici: 4, baslangic: "2026-03-16" }, { tur: "yuzde", oran: 7 })), [5884, 5472, 1094, 6566]);
  // satır 2874, indirim 287: matrah 2587 x %20 = 517,4
  assert.deepEqual(ozet(fatura({ plan: "temel", kullanici: 3, baslangic: "2026-03-23" }, { tur: "yuzde", oran: 10 })), [2874, 2587, 517, 3104]);
});

test("satır satır hesapta 1 kuruş eksik çıkan faturalar", () => {
  // satır 3832, indirim 383: matrah 3449 x %20 = 689,8
  assert.deepEqual(ozet(fatura({ plan: "temel", kullanici: 3, baslangic: "2026-03-20" }, { tur: "yuzde", oran: 10 })), [3832, 3449, 690, 4139]);
  // satırlar 8032 + 2581, indirim yok: matrah 10613 x %20 = 2122,6
  assert.deepEqual(ozet(fatura({ plan: "ekip", kullanici: 7, baslangic: "2026-01-01", bitis: "2026-03-10" })), [10613, 10613, 2123, 12736]);
});

test("zaten tutan faturalar değişmez", () => {
  assert.deepEqual(ozet(fatura({ plan: "temel", kullanici: 5, baslangic: "2025-12-15" }, { tur: "yuzde", oran: 10 }, { yil: 2026, ay: 2 })), [12900, 11610, 2322, 13932]);
  const f = fatura({ plan: "ekip", kullanici: 8, baslangic: "2026-02-10" }, { tur: "yuzde", oran: 15 }, { yil: 2026, ay: 2 }, { depolamaGb: 61.3 });
  assert.deepEqual(ozet(f), [28039, 23833, 4767, 28600]);
  // Sabit indirim ara toplamı aşamaz: matrah 0, KDV 0
  assert.deepEqual(ozet(fatura({ plan: "temel", kullanici: 3, baslangic: "2025-11-01" }, { tur: "sabit", kurus: 99999 })), [9900, 0, 0, 0]);
});

test("oran ve satırlar aynı kalır; fatura metni ve CSV düzeltilmiş KDV'yi taşır", () => {
  const f = fatura({ plan: "temel", kullanici: 4, baslangic: "2026-03-16" }, { tur: "yuzde", oran: 7 });
  assert.deepEqual(f.satirlar.map((s) => s.tutarKurus), [5110, 774]);
  assert.deepEqual(f.indirim, { etiket: "İndirim (%7)", tutarKurus: 412 });
  assert.match(faturaMetni(f), /^KDV \(%20\): 10\.94 TL$/m);
  assert.match(faturaMetni(f), /^Toplam: 65\.66 TL$/m);
  assert.equal(csvSatiri(f), "M-900;2026-03;54.72;10.94;65.66");
});
