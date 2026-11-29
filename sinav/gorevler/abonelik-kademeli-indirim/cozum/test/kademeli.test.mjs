import assert from "node:assert/strict";
import { test } from "node:test";
import { faturaOlustur } from "../src/fatura.mjs";

const KADEMELER = [{ esikKurus: 20000, oran: 5 }, { esikKurus: 50000, oran: 10 }];

test("kademeli indirim: ulaşılan en yüksek eşiğin oranı", () => {
  const musteri = { id: "M-1", abonelik: { plan: "ekip", kullanici: 8, baslangic: "2026-01-01" }, indirim: { tur: "kademeli", kademeler: KADEMELER } };
  assert.deepEqual(faturaOlustur(musteri, { yil: 2026, ay: 3 }).indirim, { etiket: "İndirim (kademeli %5)", tutarKurus: 1845 });
});

test("hiçbir eşiğe ulaşmıyorsa indirim satırı yok", () => {
  const musteri = { id: "M-2", abonelik: { plan: "temel", kullanici: 3, baslangic: "2026-01-01" }, indirim: { tur: "kademeli", kademeler: KADEMELER } };
  assert.equal(faturaOlustur(musteri, { yil: 2026, ay: 3 }).indirim, null);
});
