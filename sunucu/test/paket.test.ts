// Kurulumsuz Windows paketi: paketi üreten betik (ci/paketle.mjs), paketin başlatıcısı (dagitim/Baslat.cmd), Windows'taki
// denemesi (ci/windows-paket-test.ps1) ve sürüm akışı. Paket burada üretilmez (npm paket deposuna çıkar, node.exe Windows ister);
// neyin pakete girdiği, başlatıcının biçimi ve parçaların birbirine uyumu sınanır. Gerçek koşu GitHub'ın Windows makinesinde.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { KOK } from "./yardimci/ortam.js";

const oku = (...yol: string[]) => fs.readFileSync(path.join(KOK, ...yol), "utf8");
const ham = fs.readFileSync(path.join(KOK, "dagitim", "Baslat.cmd"));
const metin = ham.toString("utf8");
const satirlar = metin.split("\r\n");
const depodaki = oku("Baslat.cmd").split("\r\n");
/** İçinde bu metin geçen ilk satırın sırası; yoksa hata (sıra karşılaştırmaları sessizce -1 ile geçmesin). */
const sira = (icinde: string, liste = satirlar) => {
  const i = liste.findIndex((s) => s.includes(icinde));
  if (i < 0) throw new Error(`"${icinde}" geçen satır yok`);
  return i;
};
/** İki satır arasındaki bölüm (uçlar dahil). */
const bolum = (liste: string[], bas: string, son: string) => liste.slice(sira(bas, liste), sira(son, liste) + 1);

describe("paketin başlatıcısı (dagitim/Baslat.cmd)", () => {
  it("CRLF, BOM'suz; kod sayfası değişmeden önceki satırlar ASCII", () => {
    expect(ham.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))).toBe(false);
    expect(metin.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    const chcp = satirlar.findIndex((s) => s.startsWith("chcp 65001"));
    expect(chcp).toBeGreaterThan(0);
    for (const s of satirlar.slice(0, chcp)) expect(s).toMatch(/^[\x20-\x7e]*$/);
  });

  it("gidilen her etiket var; rem satırlarında % yok; her satırda çift tırnaklar dengeli; node -e parçaları derlenir", () => {
    const etiketler = new Set(satirlar.filter((s) => s.startsWith(":")).map((s) => s.slice(1).trim().toLowerCase()));
    const gidilen = [...metin.matchAll(/goto\s+:?(\w+)/gi)].map((m) => m[1].toLowerCase());
    expect(gidilen.length).toBeGreaterThan(5);
    for (const g of gidilen) expect(etiketler, g).toContain(g);
    for (const s of satirlar) {
      if (/^\s*rem\b/i.test(s)) expect(s, s).not.toContain("%");
      expect((s.match(/"/g) ?? []).length % 2, s).toBe(0);
    }
    const parcalar = [...metin.matchAll(/ -e "([^"]*)"/g)].map((m) => m[1]);
    expect(parcalar.length).toBe(3);
    for (const p of parcalar) {
      expect(() => new vm.Script(p), p).not.toThrow();
      expect(p).not.toMatch(/[%!]/);
    }
  });

  it("hiçbir şey kurmaz ve derlemez: npm çağırmaz; Node hep paketteki, PATH'teki Node'a bakmaz", () => {
    const komutlar = satirlar.filter((s) => !/^\s*rem\b/i.test(s));
    expect(komutlar.join("\n")).not.toMatch(/\bnpm\b|\bnpx\b|where node|run build/);
    // Çıplak "node" ile başlayan ya da çağıran satır yok: her çağrı node\node.exe ya da %NODE%
    for (const s of komutlar) expect(s, s).not.toMatch(/(^|\s|\/b )node(\.exe)? -/);
    expect(satirlar).toContain('set "NODE=..\\node\\node.exe"');
    expect(satirlar).toContain('"%NODE%" "node_modules\\tsx\\dist\\cli.mjs" sunucu\\src\\index.ts %*');
    // Kovan'ın kendisi alt süreçlerini kendi Node'uyla başlatır (PATH'e bakmaz): paketteki Node yeter
    expect(oku("sunucu", "src", "uyumlu.ts")).toContain('spawn(process.execPath, ["--import", TSX, AJAN_BETIGI]');
  });

  it("paket eksikse ya da paketteki Node çalışmıyorsa Kovan'ı açmadan mesaj verir", () => {
    const ac = sira("sunucu\\src\\index.ts %*");
    for (const y of ["node\\node.exe", "uygulama\\sunucu\\src\\index.ts", "uygulama\\node_modules\\tsx\\dist\\cli.mjs", "uygulama\\arayuz\\dist\\index.html"]) {
      expect(sira(`if not exist "${y}" goto paket_yok`)).toBeLessThan(ac);
    }
    expect(sira("goto klasor_yok")).toBeLessThan(sira('if not exist "node\\node.exe"'));
    expect(sira("goto node_calismiyor")).toBeLessThan(sira("cd uygulama"));
    expect(metin).toContain("Paket dosyaları bu dosyanın yanında değil");
    expect(metin).toContain("Paketteki Node çalıştırılamadı: node\\node.exe");
    expect(metin).not.toMatch(/if\s+(not\s+)?errorlevel\s+\d/i);
  });

  it("denetle: paketi dener, Kovan'ı açmaz; hata olursa beklemez", () => {
    expect(sira('if /i "%~1"=="denetle" set "DENETLE=1"')).toBeGreaterThan(0);
    const cikis = sira("if defined DENETLE goto hazir");
    expect(cikis).toBeGreaterThan(sira(":bash_tamam") - 1);
    expect(cikis).toBeLessThan(sira("/api/durum"));
    expect(satirlar).toContain("if not defined DENETLE pause");
    expect(satirlar.filter((s) => /(^|\s)pause$/.test(s) && !s.includes("DENETLE")).every((s) => satirlar.indexOf(s) > cikis)).toBe(true);
    const acan = satirlar.filter((s) => /\bstart ""/.test(s));
    expect(acan.length).toBe(2);
    for (const s of acan) expect(s.startsWith("if not defined KOVAN_TARAYICI_ACMA "), s).toBe(true);
  });

  it("bash, port ve dış ayar bölümleri depodaki başlatıcıyla aynı (Node çağrısı dışında)", () => {
    const ayni = (bas: string, son: string) => expect(bolum(satirlar, bas, son).map((s) => s.replaceAll('"%NODE%"', "node"))).toEqual(bolum(depodaki, bas, son));
    ayni("rem Ajanların Bash aracı", ":bash_tamam");
    ayni("if not defined KOVAN_PORT for /f", ":calismiyor");
    ayni("rem Sunucu ayağa kalkınca", "if not defined KOVAN_AYAR if exist");
  });
});

describe("paketi üreten betik (ci/paketle.mjs)", () => {
  const liste = () => {
    const r = spawnSync(process.execPath, [path.join(KOK, "ci", "paketle.mjs"), "--liste"], { cwd: KOK, encoding: "utf8" });
    expect(r.status, r.stderr).toBe(0);
    return r.stdout.trim().split("\n");
  };

  it("--liste: Kovan'ın çalışması için gerekenler pakette; hiçbir şey üretilmez", () => {
    const once = fs.existsSync(path.join(KOK, "paket"));
    const l = liste();
    for (const d of ["uygulama/package.json", "uygulama/package-lock.json", "uygulama/kovan.yaml", "uygulama/README.md", "uygulama/sunucu/src/index.ts",
      "uygulama/sunucu/src/ajan/kovan-ajan.ts", "uygulama/ajanlar/haritaci.md", "uygulama/akislar/is.yaml", "uygulama/ornekler/proje-ornek/package.json",
      "uygulama/ornekler/kurum-ayar.ornek.yaml", "Baslat.cmd", "BENIOKU.txt"]) expect(l, d).toContain(d);
    expect(l.some((d) => d.startsWith("uygulama/arayuz/dist/"))).toBe(true);
    expect(l.some((d) => d.startsWith("node/node"))).toBe(true);
    expect(fs.existsSync(path.join(KOK, "paket"))).toBe(once);
    // Sunucunun kökten okuduğu her klasör listede: yeni bir klasör eklenirse paket onsuz çıkmasın
    const okunan = [...oku("sunucu", "src", "sunucu.ts").matchAll(/path\.join\(kok, "([a-z]+)"/g)].map((m) => m[1]).filter((k) => k !== "calisma");
    expect(okunan.length).toBeGreaterThanOrEqual(4);
    for (const k of new Set(okunan)) expect(l.some((d) => d === `uygulama/${k}` || d.startsWith(`uygulama/${k}/`) || d.startsWith(`uygulama/${k}.`)), k).toBe(true);
  });

  it("pakete yalnızca git'in izlediği dosyalar girer: testler, sınav, çalışma klasörü, kişisel notlar giremez", () => {
    const izlenen = new Set(spawnSync("git", ["ls-files", "-z"], { cwd: KOK, encoding: "utf8" }).stdout.split("\0").filter(Boolean));
    expect(izlenen.size).toBeGreaterThan(100);
    const kaynak = liste().filter((d) => d.startsWith("uygulama/") && !d.includes("**")).map((d) => d.slice("uygulama/".length));
    expect(kaynak.length).toBeGreaterThan(40);
    for (const d of kaynak) {
      expect(izlenen.has(d), d).toBe(true);
      expect(d, d).not.toMatch(/^(sunucu\/test|sinav|calisma|ci|docs|\.github|arayuz\/src)\//);
      expect(d, d).not.toMatch(/(^|\/)(\.env|CLAUDE)|\.log$|hedef-mimari|notebooklm/);
    }
  });

  it("Windows'a özgü tuzaklar: klasör kopyası dosya dosya (fs.cpSync yok), yol uzunluğu ve ASCII dışı ad denetimi var, zip yalnızca Windows'ta", () => {
    const betik = oku("ci", "paketle.mjs");
    expect(betik.split("\n").filter((s) => !s.trim().startsWith("//")).join("\n")).not.toContain("cpSync");
    expect(betik).toContain("npm ci --omit=dev");
    expect(betik).toMatch(/YOL_SINIRI = \d+/);
    expect(betik).toContain("ASCII dışı dosya adı");
    expect(betik).toContain("Node'un lisans dosyası bulunamadı");
    expect(betik).toMatch(/if \(!WINDOWS\) \{\n\s+console\.log\("\[6\/6\] Zip üretilmedi/);
    // Arayüzün güncelliği başlatıcıdaki denetimle aynı dosyalara bakar
    const bakilan = /\[("arayuz\/src", "arayuz\/index\.html", "vite\.config\.ts")\]/.exec(betik)?.[1].replaceAll('"', "'").replaceAll(", ", ",");
    expect(depodaki.join("\n")).toContain(`[${bakilan}]`);
  });

  it("çıktı klasörü ve BENİOKU: paket/ izlenmez; BENİOKU CRLF ve başlatıcının bildiği kipleri anlatır", () => {
    expect(oku(".gitignore").split("\n")).toContain("paket/");
    expect(oku(".gitattributes")).toMatch(/^dagitim\/BENIOKU\.txt\s+text\s+eol=crlf$/m);
    const beni = oku("dagitim", "BENIOKU.txt");
    expect(beni.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    for (const s of ["Baslat.cmd --deneme", "Baslat.cmd denetle", "uygulama\\calisma", "Git for Windows", "%USERPROFILE%\\.kovan\\kovan.yaml"]) expect(beni, s).toContain(s);
    expect(metin).toContain("%USERPROFILE%\\.kovan\\kovan.yaml");
  });
});

// Betik burada koşmaz (cmd.exe ve Windows ister); başlatıcıyla uyumu sınanır.
describe("paketin Windows'ta denemesi (ci/windows-paket-test.ps1) ve sürüm akışı", () => {
  const betik = oku("ci", "windows-paket-test.ps1");
  const akis = oku(".github", "workflows", "windows-paket.yml");

  it("betik ASCII; çıktıda aradığı her parça paketin başlatıcısında geçer", () => {
    expect(betik).toMatch(/^[\x09\x0a\x20-\x7e]*$/);
    const aranan = [...betik.matchAll(/\.cikti -c?(?:not)?match '([^']+)'/g)].map((m) => m[1].replace(/\\(.)/g, "$1"));
    expect(aranan.length).toBeGreaterThanOrEqual(5);
    for (const a of aranan) expect(metin, a).toContain(a);
  });

  it("paketin üretildiği yeri, başlatıcının kiplerini ve ortam değişkenlerini kullanır; işi baştan sona sürer", () => {
    expect(betik).toContain("'paket\\kovan-windows.zip'");
    expect(oku("ci", "paketle.mjs")).toContain('path.join(hedef, "kovan-windows.zip")');
    expect(betik).toContain("'call Baslat.cmd denetle'");
    expect(betik).toContain("'call Baslat.cmd --deneme'");
    expect(betik).toContain('& node "$repo\\ci\\is-dene.mjs" $adres "$uyg\\ornekler\\proje-ornek"');
    for (const d of ["KOVAN_TARAYICI_ACMA", "KOVAN_PORT"]) {
      expect(betik).toContain(`$env:${d} =`);
      expect(metin).toContain(d);
    }
    const kok = /id="([a-z]+)"/.exec(betik)?.[1];
    expect(oku("arayuz", "index.html")).toContain(`<div id="${kok}">`);
    // Öteki Windows denemesiyle port çakışmaz (ikisi aynı gönderimde ayrı makinelerde koşar; elle koşana da çakışmasın)
    expect(/\$port = (\d+)/.exec(betik)?.[1]).not.toBe(/\$port = (\d+)/.exec(oku("ci", "windows-baslat-test.ps1"))?.[1]);
  });

  it("iş akışı: paket Windows'ta üretilir ve denenir; yazma izni yalnızca sürümü oluşturan işte, sır yok", () => {
    expect(akis).toMatch(/^permissions:\n {2}contents: read$/m);
    expect(akis).not.toContain("secrets.");
    const [paket, surum] = akis.split(/^ {2}surum:$/m);
    expect(surum).toBeTruthy();
    expect(paket).toMatch(/runs-on: windows-latest/);
    expect(paket).not.toMatch(/contents: write/);
    for (const adim of ["run: npm ci --no-audit --no-fund", "run: npm run build", "run: node ci/paketle.mjs", "run: ./ci/windows-paket-test.ps1"]) expect(paket, adim).toContain(adim);
    expect(paket.indexOf("run: ./ci/windows-paket-test.ps1")).toBeGreaterThan(paket.indexOf("run: node ci/paketle.mjs"));
    expect(paket).toContain("paket/kovan-windows.zip");
    // Sürüm: yalnızca etiketle, yalnızca paket işi (deneme dahil) geçtiyse; etiket package.json'daki sürümle aynı olmalı
    expect(surum).toMatch(/needs: paket\n\s+if: startsWith\(github\.ref, 'refs\/tags\/v'\)/);
    expect((surum.match(/contents: write/g) ?? []).length).toBe(1);
    expect(surum).toContain("gh release create");
    expect(surum).toContain("--verify-tag");
    expect(paket).toContain('if ($env:ETIKET -ne "v$surum")');
    // Etiket adı betiğe doğrudan yazılmaz, ortam değişkeniyle geçer
    expect(akis.split("\n").filter((s) => /^\s+(run:|\$|if \(|gh |cp |surum=)/.test(s)).join("\n")).not.toContain("${{");
  });
});
