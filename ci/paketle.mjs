// Kovan'ın kurulumsuz Windows paketini üretir: paket/kovan/ klasörü ve paket/kovan-windows.zip.
//   node ci/paketle.mjs                 paketi üretir (önce: npm ci ve npm run build; npm paket deposuna erişim gerekir)
//   node ci/paketle.mjs --liste         pakete girecek izlenen dosyaları yazar; hiçbir şey üretmez
//   node ci/paketle.mjs --hedef <yol>   çıktı klasörü (varsayılan: paket)
// Paketin içi:
//   Baslat.cmd, BENIOKU.txt, SURUM.txt
//   node\       bu betiği koşturan Node (node.exe) ve lisansı: kullanıcının bilgisayarında Node gerekmez
//   uygulama\   Kovan'ın kaynağı, derlenmiş arayüz, çalışma zamanı bağımlılıkları (geliştirme araçları hariç), örnekler
// Pakete yalnızca git'in izlediği dosyalar ve arayüzün derlemesi girer: çalışma klasörü, günlükler, izlenmeyen notlar giremez.
// Windows paketi Windows'ta üretilir (node.exe ve esbuild işletim sistemine özgü); bunu GitHub'ın Windows makinesi yapar
// (.github/workflows/windows-paket.yml) ve paketi orada dener (ci/windows-paket-test.ps1). Başka işletim sisteminde de koşar:
// çıkan klasör o makinenin Node'unu taşır ve yalnızca paketin içeriğini denemeye yarar; zip üretilmez.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { values } = parseArgs({ options: { liste: { type: "boolean" }, hedef: { type: "string" } } });
const WINDOWS = process.platform === "win32";

/** Pakete giren izlenen dosyalar ve klasörler (repo köküne göre). Arayüzün derlemesi (arayuz/dist) ayrıca eklenir. */
const ICERIK = ["package.json", "package-lock.json", "kovan.yaml", "README.md", "sunucu/src", "ajanlar", "akislar", "ornekler"];
/** Paket kökündeki dosyalar: depodaki yeri → paketteki adı. */
const KOK_DOSYALARI = { "dagitim/Baslat.cmd": "Baslat.cmd", "dagitim/BENIOKU.txt": "BENIOKU.txt" };
/** Paketin kökünden en uzun yol. Windows'ta yol 260 karakteri geçemez; kullanıcının klasörü de bu sınıra dahildir. */
const YOL_SINIRI = 170;

function dur(mesaj) {
  console.error(`\nPaket üretilemedi: ${mesaj}\n`);
  process.exit(1);
}
function calistir(komut, argumanlar, secenek = {}) {
  return spawnSync(komut, argumanlar, { cwd: kok, encoding: "utf8", ...secenek });
}

/** Git'in izlediği dosyalar (verilen yollar altında). İzlenmeyen hiçbir dosya pakete giremez. */
function izlenenler(yollar) {
  const r = calistir("git", ["ls-files", "-z", "--", ...yollar]);
  if (r.error || r.status !== 0) dur(`git çalışmadı (${r.error?.message ?? String(r.stderr).trim()}). Pakete yalnızca git'in izlediği dosyalar girer; depo klasöründe ve git kuruluyken koştur.`);
  return r.stdout.split("\0").filter(Boolean).sort();
}
function kopyala(kaynak, hedef) {
  fs.mkdirSync(path.dirname(hedef), { recursive: true });
  fs.copyFileSync(kaynak, hedef);
}
/** Klasördeki bütün dosyalar (köke göre, / ile). */
function dosyalar(klasor, on = "") {
  return fs.readdirSync(klasor, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? dosyalar(path.join(klasor, e.name), `${on}${e.name}/`) : [`${on}${e.name}`]);
}

const uygulamaDosyalari = izlenenler(ICERIK);
for (const eksik of [...ICERIK, ...Object.keys(KOK_DOSYALARI)]) {
  if (!fs.existsSync(path.join(kok, eksik))) dur(`${eksik} yok.`);
}
if (izlenenler(Object.keys(KOK_DOSYALARI)).length !== Object.keys(KOK_DOSYALARI).length && !values.liste) {
  console.log("  UYARI: dagitim/ altındaki dosyalar henüz git'e eklenmemiş; çalışma kopyasındaki halleri kullanılıyor.");
}

if (values.liste) {
  for (const d of uygulamaDosyalari) console.log(`uygulama/${d}`);
  for (const [, ad] of Object.entries(KOK_DOSYALARI)) console.log(ad);
  console.log("uygulama/arayuz/dist/** (arayüzün derlemesi)");
  console.log("uygulama/node_modules/** (çalışma zamanı bağımlılıkları)");
  console.log(`node/${WINDOWS ? "node.exe" : "node"}`);
  process.exit(0);
}

// --- Arayüz derlenmiş ve güncel mi (Baslat.cmd'deki denetimin aynısı)
const dist = path.join(kok, "arayuz", "dist");
if (!fs.existsSync(path.join(dist, "index.html"))) dur("arayüz derlenmemiş (arayuz/dist/index.html yok). Önce: npm run build");
const derleme = fs.statSync(path.join(dist, "index.html")).mtimeMs;
const yeni = (y) => { const s = fs.statSync(y); return s.isDirectory() ? fs.readdirSync(y).some((x) => yeni(path.join(y, x))) : s.mtimeMs > derleme; };
if (["arayuz/src", "arayuz/index.html", "vite.config.ts"].some((y) => fs.existsSync(path.join(kok, y)) && yeni(path.join(kok, y)))) {
  dur("arayüzün derlemesi kaynağından eski. Önce: npm run build");
}

const surum = String(JSON.parse(fs.readFileSync(path.join(kok, "package.json"), "utf8")).version ?? "");
if (!/^\d+\.\d+\.\d+/.test(surum)) dur(`package.json'daki sürüm okunamadı: "${surum}"`);

// --- Klasör: yalnızca kendi ürettiğimiz iki şey silinir (kovan/ ve zip)
const hedef = path.resolve(kok, values.hedef ?? "paket");
const paket = path.join(hedef, "kovan");
const uygulama = path.join(paket, "uygulama");
const zip = path.join(hedef, "kovan-windows.zip");
console.log(`[1/6] Klasör hazırlanıyor: ${paket}`);
fs.rmSync(paket, { recursive: true, force: true });
fs.rmSync(zip, { force: true });
fs.mkdirSync(uygulama, { recursive: true });

console.log(`[2/6] Kovan kopyalanıyor (${uygulamaDosyalari.length} izlenen dosya ve derlenmiş arayüz)...`);
for (const d of uygulamaDosyalari) kopyala(path.join(kok, d), path.join(uygulama, d));
for (const d of dosyalar(dist)) kopyala(path.join(dist, d), path.join(uygulama, "arayuz", "dist", d));
for (const [kaynak, ad] of Object.entries(KOK_DOSYALARI)) kopyala(path.join(kok, kaynak), path.join(paket, ad));

// Başlatıcı CRLF olmalı: LF ile cmd etiketleri ve goto'ları bozabilir
const baslatici = fs.readFileSync(path.join(paket, "Baslat.cmd"));
const lf = baslatici.filter((b) => b === 10).length;
const crlf = baslatici.toString("latin1").split("\r\n").length - 1;
if (lf === 0 || lf !== crlf) dur(`dagitim/Baslat.cmd CRLF değil (${crlf} CRLF, ${lf - crlf} yalın LF). .gitattributes'taki "*.cmd text eol=crlf" kuralına bak.`);

console.log("[3/6] Çalışma zamanı bağımlılıkları kuruluyor (geliştirme araçları hariç)...");
const npm = spawnSync("npm ci --omit=dev --no-audit --no-fund --loglevel=error", { cwd: uygulama, stdio: "inherit", shell: true });
if (npm.status !== 0) dur(`npm ci başarısız (çıkış kodu ${npm.status}). İnternet bağlantını ya da npm paket deposunu kontrol et.`);
const eksikler = ["node_modules/tsx/dist/cli.mjs", "node_modules/fastify/package.json", `node_modules/@esbuild/${process.platform}-${process.arch}/package.json`]
  .filter((y) => !fs.existsSync(path.join(uygulama, y)));
if (eksikler.length) dur(`bağımlılıklar eksik kuruldu: ${eksikler.join(", ")}`);
for (const fazla of ["vite", "vitest", "typescript"]) {
  if (fs.existsSync(path.join(uygulama, "node_modules", fazla))) dur(`geliştirme aracı pakete girdi: node_modules/${fazla}`);
}
// Bağımlılıkların kendi test verilerinde ASCII dışı adlar olabiliyor (ör. "snow ☃"); zip açılırken sorun çıkarır ve Kovan
// çalışırken kullanılmaz. Yalnızca test klasörlerinin altındakiler silinir; başka yerde kalırsa aşağıdaki denetim durdurur.
const silinen = [];
const ayikla = (klasor, on) => {
  for (const e of fs.readdirSync(klasor, { withFileTypes: true })) {
    const [tam, goreli] = [path.join(klasor, e.name), `${on}${e.name}`];
    if (/[^\x20-\x7e]/.test(e.name) && /\/(test|tests|__tests__)\//.test(`/${goreli}`)) { fs.rmSync(tam, { recursive: true, force: true }); silinen.push(goreli); }
    else if (e.isDirectory()) ayikla(tam, `${goreli}/`);
  }
};
ayikla(path.join(uygulama, "node_modules"), "");
if (silinen.length) console.log(`     bağımlılıkların test verisinden ${silinen.length} ASCII dışı adlı girdi çıkarıldı: ${silinen.join(", ")}`);

console.log(`[4/6] Node pakete ekleniyor: ${process.version} (${process.platform}-${process.arch})`);
const nodeAdi = WINDOWS ? "node.exe" : "node";
const nodeKlasoru = path.dirname(fs.realpathSync(process.execPath));
fs.mkdirSync(path.join(paket, "node"), { recursive: true });
// Windows'un node.exe'si tek başına çalışır, kopyalanır. Başka sistemlerde Node kendi kitaplıklarına bağlı olabilir
// (ör. Homebrew): orada kopyalanmaz, bağlanır; klasör zaten yalnızca deneme içindir.
if (WINDOWS) kopyala(process.execPath, path.join(paket, "node", nodeAdi));
else fs.symlinkSync(fs.realpathSync(process.execPath), path.join(paket, "node", nodeAdi));
const lisans = ["LICENSE", "../LICENSE", "../share/doc/node/LICENSE"].map((y) => path.join(nodeKlasoru, y)).find((y) => fs.existsSync(y));
if (lisans) kopyala(lisans, path.join(paket, "node", "LICENSE"));
else if (WINDOWS) dur(`Node'un lisans dosyası bulunamadı (${nodeKlasoru}\\LICENSE). Node, lisansıyla birlikte dağıtılır; Node'u nodejs.org'daki zip'ten ya da setup-node ile kur.`);
else console.log("  UYARI: Node'un lisans dosyası bulunamadı; bu klasör dağıtılmaz, yalnızca deneme içindir.");
// Paketteki Node, paketteki bağımlılıklarla Kovan'ın ayarlarını yükleyebiliyor mu (tsx ve esbuild çalışıyor mu)?
const yokla = spawnSync(path.join(paket, "node", nodeAdi), ["node_modules/tsx/dist/cli.mjs", "-e",
  "import('./sunucu/src/ayarlar.ts').then((m) => { m.ayarlariYukle(process.cwd(), null); console.log('ayarlar-yuklendi'); })"], { cwd: uygulama, encoding: "utf8" });
if (yokla.status !== 0 || !yokla.stdout.includes("ayarlar-yuklendi")) dur(`paketteki Node, Kovan'ın kodunu çalıştıramadı: ${String(yokla.stderr || yokla.error?.message).trim().split("\n").slice(-3).join(" | ")}`);

console.log("[5/6] Paket denetleniyor...");
const commit = calistir("git", ["rev-parse", "--short", "HEAD"]).stdout.trim();
const degisik = calistir("git", ["status", "--porcelain", "--", ...ICERIK, "arayuz", "dagitim", "vite.config.ts"]).stdout.trim() !== "";
fs.writeFileSync(path.join(paket, "SURUM.txt"),
  [`Kovan ${surum}`, `Node ${process.version} (${process.platform}-${process.arch})`, `Kaynak: ${commit || "bilinmiyor"}${degisik ? " + kaydedilmemiş değişiklikler" : ""}`, ""].join("\r\n"));
const hepsi = dosyalar(paket);
const asciiDisi = hepsi.filter((d) => /[^\x20-\x7e]/.test(d));
if (asciiDisi.length) dur(`pakette ASCII dışı dosya adı var (zip açılırken bozulabilir): ${asciiDisi.slice(0, 3).join(", ")}`);
const enUzun = hepsi.reduce((a, b) => (b.length > a.length ? b : a), "");
if (`kovan/${enUzun}`.length > YOL_SINIRI) dur(`pakette çok uzun bir yol var (${`kovan/${enUzun}`.length} karakter, sınır ${YOL_SINIRI}): ${enUzun}`);
const istenmeyen = hepsi.filter((d) => /(^|\/)(\.env[^/]*|\.git|calisma|sinav-sonuc|CLAUDE[^/]*\.md|[^/]*\.log)(\/|$)/.test(d) && !d.startsWith("uygulama/node_modules/"));
if (istenmeyen.length) dur(`pakete girmemesi gereken dosya girdi: ${istenmeyen.slice(0, 3).join(", ")}`);
const boyut = hepsi.reduce((t, d) => t + fs.statSync(path.join(paket, d)).size, 0);
console.log(`     ${hepsi.length} dosya, ${Math.round(boyut / 1024 / 1024)} MB; en uzun yol ${`kovan/${enUzun}`.length} karakter`);

if (!WINDOWS) {
  console.log("[6/6] Zip üretilmedi: bu makine Windows değil, pakete bu makinenin Node'u kondu.");
  console.log(`\nDeneme klasörü hazır: ${paket}\nWindows paketi GitHub'ın Windows makinesinde üretilir (.github/workflows/windows-paket.yml).`);
  process.exit(0);
}

console.log("[6/6] Zip oluşturuluyor...");
// Windows'un kendi tar'ı (bsdtar) zip yazar; Git'in tar'ı yazamaz, o yüzden tam yol verilir. Olmazsa PowerShell.
const tar = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe");
let z = fs.existsSync(tar) ? spawnSync(tar, ["-a", "-c", "-f", "kovan-windows.zip", "kovan"], { cwd: hedef, stdio: "inherit" }) : { status: 1 };
if (z.status !== 0 || !fs.existsSync(zip)) {
  fs.rmSync(zip, { force: true });
  z = spawnSync("powershell", ["-NoProfile", "-Command", "Compress-Archive -Path kovan -DestinationPath kovan-windows.zip -Force"], { cwd: hedef, stdio: "inherit" });
}
if (z.status !== 0 || !fs.existsSync(zip)) dur("zip oluşturulamadı.");
console.log(`\nHazır: ${zip} (${Math.round(fs.statSync(zip).size / 1024 / 1024)} MB) · Kovan ${surum} · Node ${process.version}`);
