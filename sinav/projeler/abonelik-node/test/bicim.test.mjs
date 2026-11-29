import assert from "node:assert/strict";
import { test } from "node:test";
import { faturaMetni } from "../src/bicim.mjs";
import { faturaOlustur } from "../src/fatura.mjs";

test("fatura metni: satırlar, ara toplam, indirim, KDV, toplam", () => {
  const musteri = { id: "M-102", abonelik: { plan: "temel", kullanici: 5, baslangic: "2025-12-15" }, indirim: { tur: "yuzde", oran: 10 } };
  assert.equal(faturaMetni(faturaOlustur(musteri, { yil: 2026, ay: 2 })), [
    "Fatura: M-102 · 2026-02",
    "  Temel planı: 99.00 TL",
    "  Ek kullanıcı (2): 30.00 TL",
    "Ara toplam: 129.00 TL",
    "İndirim (%10): -12.90 TL",
    "KDV (%20): 23.22 TL",
    "Toplam: 139.32 TL",
  ].join("\n"));
});
