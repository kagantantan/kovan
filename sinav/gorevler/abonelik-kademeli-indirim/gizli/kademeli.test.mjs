import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { faturaMetni } from "../src/bicim.mjs";
import { csvSatiri } from "../src/disaAktar.mjs";
import { faturaOlustur } from "../src/fatura.mjs";

const MART = { yil: 2026, ay: 3 };
const KADEMELER = [{ esikKurus: 20000, oran: 5 }, { esikKurus: 50000, oran: 10 }];
const musteri = (abonelik, indirim) => ({ id: "M-900", abonelik, ...(indirim ? { indirim } : {}) });
const kademeli = (kademeler = KADEMELER, ek = {}) => ({ tur: "kademeli", kademeler, ...ek });
const EKIP = { plan: "ekip", kullanici: 8, baslangic: "2026-01-01" };        // ara toplam 36900
const KURUMSAL = { plan: "kurumsal", kullanici: 40, baslangic: "2025-09-01" }; // ara toplam 134900
const TEMEL = { plan: "temel", kullanici: 3, baslangic: "2025-11-01" };        // ara toplam 9900

test("ulaşılan en yüksek eşiğin oranı uygulanır", () => {
  const f = faturaOlustur(musteri(EKIP, kademeli()), MART);
  assert.deepEqual(f.indirim, { etiket: "İndirim (kademeli %5)", tutarKurus: 1845 });
  assert.deepEqual([f.araToplam, f.matrah, f.kdv, f.toplam], [36900, 35055, 7011, 42066]);
  const g = faturaOlustur(musteri(KURUMSAL, kademeli()), MART);
  assert.deepEqual(g.indirim, { etiket: "İndirim (kademeli %10)", tutarKurus: 13490 });
  assert.deepEqual([g.araToplam, g.matrah, g.kdv, g.toplam], [134900, 121410, 24282, 145692]);
});

test("eşiğe tam eşit ara toplam o kademeyi alır; indirim yüzde gibi yuvarlanır", () => {
  const f = faturaOlustur(musteri(TEMEL, kademeli([{ esikKurus: 9900, oran: 5 }])), MART);
  assert.deepEqual(f.indirim, { etiket: "İndirim (kademeli %5)", tutarKurus: 495 });
  // 16 Mart başlangıç: ara toplam 5110; %7 = 357,7 -> 358
  const g = faturaOlustur(musteri({ plan: "temel", kullanici: 2, baslangic: "2026-03-16" }, kademeli([{ esikKurus: 5000, oran: 7 }])), MART);
  assert.equal(g.indirim.tutarKurus, 358);
});

test("hiçbir eşiğe ulaşılmıyorsa indirim yoktur: satır çıkmaz", () => {
  const f = faturaOlustur(musteri(TEMEL, kademeli()), MART);
  assert.equal(f.indirim, null);
  assert.deepEqual([f.araToplam, f.matrah, f.kdv, f.toplam], [9900, 9900, 1980, 11880]);
  assert.doesNotMatch(faturaMetni(f), /İndirim/);
  // bir kuruş eksik: eşiğe ulaşmaz
  assert.equal(faturaOlustur(musteri(TEMEL, kademeli([{ esikKurus: 9901, oran: 5 }])), MART).indirim, null);
});

test("fatura metni ve CSV kademeli indirimi taşır", () => {
  const f = faturaOlustur(musteri(EKIP, kademeli()), MART);
  assert.match(faturaMetni(f), /^İndirim \(kademeli %5\): -18\.45 TL$/m);
  assert.match(faturaMetni(f), /^Toplam: 420\.66 TL$/m);
  assert.equal(csvSatiri(f), "M-900;2026-03;350.55;70.11;420.66");
});

test("sonDonem öteki türlerdeki gibi çalışır", () => {
  assert.notEqual(faturaOlustur(musteri(EKIP, kademeli(KADEMELER, { sonDonem: "2026-03" })), MART).indirim, null);
  assert.equal(faturaOlustur(musteri(EKIP, kademeli(KADEMELER, { sonDonem: "2026-02" })), MART).indirim, null);
});

test("geçersiz kademeler fatura oluşturulurken reddedilir", () => {
  const dene = (kademeler) => () => faturaOlustur(musteri(EKIP, { tur: "kademeli", kademeler }), MART);
  assert.throws(dene([]), RangeError);
  assert.throws(dene(undefined), RangeError);
  assert.throws(dene("20000:5"), RangeError);
  assert.throws(dene([{ esikKurus: 0, oran: 5 }]), RangeError);
  assert.throws(dene([{ esikKurus: 20000.5, oran: 5 }]), RangeError);
  assert.throws(dene([{ esikKurus: 20000, oran: 0 }]), RangeError);
  assert.throws(dene([{ esikKurus: 20000, oran: 101 }]), RangeError);
  assert.throws(dene([{ esikKurus: 20000, oran: 2.5 }]), RangeError);
  assert.throws(dene([{ esikKurus: 50000, oran: 10 }, { esikKurus: 20000, oran: 5 }]), RangeError);   // artan değil
  assert.throws(dene([{ esikKurus: 20000, oran: 5 }, { esikKurus: 20000, oran: 10 }]), RangeError);   // eşit eşik
});

test("yüzde ve sabit indirim değişmez; bilinmeyen tür yine reddedilir", () => {
  const y = faturaOlustur(musteri({ plan: "temel", kullanici: 5, baslangic: "2025-12-15" }, { tur: "yuzde", oran: 10 }), MART);
  assert.deepEqual(y.indirim, { etiket: "İndirim (%10)", tutarKurus: 1290 });
  const s = faturaOlustur(musteri(KURUMSAL, { tur: "sabit", kurus: 50000 }), MART);
  assert.deepEqual(s.indirim, { etiket: "İndirim (sabit)", tutarKurus: 50000 });
  assert.deepEqual([s.matrah, s.kdv, s.toplam], [84900, 16980, 101880]);
  assert.throws(() => faturaOlustur(musteri(EKIP, { tur: "kupon", kod: "X" }), MART), RangeError);
  assert.equal(faturaOlustur(musteri(TEMEL), MART).indirim, null);
});

test("kural belgesi: K5 kademeli indirimi anlatır", () => {
  const kurallar = fs.readFileSync(new URL("../docs/kurallar.md", import.meta.url), "utf8");
  const bas = kurallar.indexOf("## K5");
  assert.match(kurallar.slice(bas, kurallar.indexOf("\n## ", bas + 1)), /kademeli/i);
});
