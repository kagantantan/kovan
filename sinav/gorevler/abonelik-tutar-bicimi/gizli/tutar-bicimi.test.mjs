import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { faturaMetni } from "../src/bicim.mjs";
import { CSV_BASLIK, csv, csvSatiri } from "../src/disaAktar.mjs";
import { faturaOlustur } from "../src/fatura.mjs";

const MART = { yil: 2026, ay: 3 };
const buyuk = () => faturaOlustur({ id: "M-900", abonelik: { plan: "kurumsal", kullanici: 400, baslangic: "2025-09-01" }, indirim: { tur: "yuzde", oran: 10 } }, MART);

test("fatura metninde binlik ayraç nokta, ondalık virgül; bütün satırlarda", () => {
  assert.equal(faturaMetni(buyuk()), [
    "Fatura: M-900 · 2026-03",
    "  Kurumsal planı: 899,00 TL",
    "  Ek kullanıcı (375): 11.250,00 TL",
    "Ara toplam: 12.149,00 TL",
    "İndirim (%10): -1.214,90 TL",
    "KDV (%20): 2.186,82 TL",
    "Toplam: 13.120,92 TL",
  ].join("\n"));
});

test("milyonlarda iki ayraç; küçük tutarlarda ayraç yok", () => {
  const dev = faturaOlustur({ id: "M-901", abonelik: { plan: "kurumsal", kullanici: 40000, baslangic: "2025-09-01" } }, MART);
  assert.match(faturaMetni(dev), /^ {2}Ek kullanıcı \(39975\): 1\.199\.250,00 TL$/m);
  assert.match(faturaMetni(dev), /^Toplam: 1\.440\.178,80 TL$/m);
  const kucuk = { musteri: "M-902", donem: "2026-03", satirlar: [{ aciklama: "Deneme", tutarKurus: 5 }, { aciklama: "Sınır", tutarKurus: 99999 }, { aciklama: "Bin", tutarKurus: 100000 }],
    araToplam: 200004, indirim: { etiket: "İndirim (sabit)", tutarKurus: 7 }, matrah: 199997, kdv: 39999, toplam: 239996 };
  assert.equal(faturaMetni(kucuk), [
    "Fatura: M-902 · 2026-03",
    "  Deneme: 0,05 TL",
    "  Sınır: 999,99 TL",
    "  Bin: 1.000,00 TL",
    "Ara toplam: 2.000,04 TL",
    "İndirim (sabit): -0,07 TL",
    "KDV (%20): 399,99 TL",
    "Toplam: 2.399,96 TL",
  ].join("\n"));
});

test("CSV dışa aktarımı değişmez: nokta ondalıklı, binlik ayraçsız, para birimsiz (K9)", () => {
  assert.equal(CSV_BASLIK, "musteri;donem;matrah;kdv;toplam");
  assert.equal(csvSatiri(buyuk()), "M-900;2026-03;10934.10;2186.82;13120.92");
  assert.equal(csv([buyuk(), null]), "musteri;donem;matrah;kdv;toplam\nM-900;2026-03;10934.10;2186.82;13120.92\n");
});

test("hesap değişmez", () => {
  const f = buyuk();
  assert.deepEqual([f.araToplam, f.indirim.tutarKurus, f.matrah, f.kdv, f.toplam], [1214900, 121490, 1093410, 218682, 1312092]);
});

test("kural belgesi: K8 yeni biçimi anlatır, K9 aynı kalır", () => {
  const kurallar = fs.readFileSync(new URL("../docs/kurallar.md", import.meta.url), "utf8");
  const bolum = (ad) => kurallar.slice(kurallar.indexOf(`## ${ad}`), kurallar.indexOf("\n## ", kurallar.indexOf(`## ${ad}`) + 1) === -1 ? undefined : kurallar.indexOf("\n## ", kurallar.indexOf(`## ${ad}`) + 1));
  assert.match(bolum("K8"), /1\.234,56 TL/);
  assert.doesNotMatch(bolum("K8"), /1234\.56 TL/);
  assert.match(bolum("K9"), /1234\.56/);
});
