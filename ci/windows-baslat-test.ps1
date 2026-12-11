# Windows baslaticisini (Baslat.cmd) gercek bir Windows makinesinde uctan uca dener (GitHub'in Windows makinesi):
#   depoyu bosluklu ve Turkce harfli bir klasore kopyalar,
#   "Baslat.cmd hazirla" ile paketleri kurar ve arayuzu derler; ikinci kosuda yeniden kurmadigini gorur,
#   "Baslat.cmd --deneme" ile Kovan'i acar; durumun, deneme motorunun ve arayuzun geldigini dogrular,
#   Kovan acikken ikinci baslatmanin "zaten calisiyor" dedigini,
#   acik Kovan'da bir isin bastan sona kostugunu (ci/is-dene.mjs: harita, is karti, kirmizi test, kod, yama, kabul),
#   PATH'te Node yokken yaygin kurulum yerinde buldugunu,
#   Node hic yokken ve zip acilmadan calistirilinca anlasilir mesaj verdigini dener.
# Elle (Windows'ta, PowerShell 7):  pwsh -File ci\windows-baslat-test.ps1
# Dosya ASCII'dir. Baslat.cmd'nin Turkce mesajlari ASCII parcalariyla aranir (kod sayfasi farki sonucu degistirmesin diye);
# aranan her parcanin Baslat.cmd'de gectigini sunucu/test/baslat-windows.test.ts sinar.
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
$repo = (Resolve-Path "$PSScriptRoot\..").Path
$port = 8797
$kalan = 0
$gecici = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { [IO.Path]::GetTempPath().TrimEnd('\') }

# Kalan denetimler ve beklenmeyen hatalar GitHub'da not olarak da gorunur (gunluk acilmadan okunabilsin diye).
function Not-Yaz([string]$duzey, [string]$metin) {
    $tek = ($metin -replace "`r", '' -replace "`n", '%0A')
    if ($tek.Length -gt 1500) { $tek = $tek.Substring(0, 1500) }
    Write-Host "::$duzey title=Baslatici testi::$tek"
}
function Denet([string]$ad, [bool]$tamam, [string]$ayrinti = '') {
    if (-not $tamam) { $script:kalan++; Not-Yaz 'error' "KALDI: $ad $ayrinti" }
    Write-Host ("[{0}] {1} {2}" -f $(if ($tamam) { 'OK' } else { 'XX' }), $ad, $ayrinti)
}
# Komutu cmd ile kosturur; ciktiyi dosyadan okur. Sure dolarsa surec agacini kapatir (kod -1): beklenmedik bir "pause" isi kilitlemesin.
function Cmd-Calistir([string]$klasor, [string]$komut, [int]$sureSn = 900) {
    $gunluk = Join-Path $gecici ("kovan-cmd-{0}.log" -f [guid]::NewGuid().ToString('N'))
    $p = Start-Process cmd.exe -ArgumentList '/c', "$komut > `"$gunluk`" 2>&1" -WorkingDirectory $klasor -PassThru -WindowStyle Hidden
    $null = $p.Handle
    if ($p.WaitForExit($sureSn * 1000)) { $kod = $p.ExitCode } else { taskkill /T /F /PID $p.Id 2>&1 | Out-Null; $kod = -1 }
    $cikti = if (Test-Path $gunluk) { Get-Content $gunluk -Raw -Encoding utf8 } else { '' }
    return @{ kod = $kod; cikti = "$cikti" }
}
function Son-Satirlar([string]$cikti) {
    return ((($cikti -split "`n") | ForEach-Object { $_.Trim() } | Where-Object { $_ } | Select-Object -Last 4) -join ' | ')
}
function Port-Bosalsin() {
    for ($b = 0; $b -lt 20; $b++) {
        if (-not (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)) { return }
        Start-Sleep -Seconds 1
    }
}
trap {
    Not-Yaz 'error' "Beklenmeyen hata ($($_.InvocationInfo.ScriptLineNumber). satir): $_"
    exit 1
}

# --- Depoyu kopyala: kullanici klasorlerinde bosluk ve Turkce harf olabilir
$taban = Join-Path $gecici ("Kullan{0}c{0} Klas{1}r{2}\Kovan Testi" -f [char]0x131, [char]0xF6, [char]0xFC)
if (Test-Path $taban) { Remove-Item $taban -Recurse -Force }
New-Item -ItemType Directory -Force $taban | Out-Null
$kovan = Join-Path $taban 'kovan'
robocopy $repo $kovan /E /XD .git node_modules calisma dist /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Depo kopyalanamadi (robocopy $LASTEXITCODE)" }
Denet 'Depo kopyalandi' (Test-Path "$kovan\Baslat.cmd") $kovan

$bayt = [IO.File]::ReadAllBytes("$kovan\Baslat.cmd")
$crlf = 0; $lf = 0
for ($i = 0; $i -lt $bayt.Length; $i++) {
    if ($bayt[$i] -eq 10) { if ($i -gt 0 -and $bayt[$i - 1] -eq 13) { $crlf++ } else { $lf++ } }
}
Denet 'Baslat.cmd satir sonlari CRLF' ($crlf -gt 50 -and $lf -eq 0) "$crlf CRLF, $lf yalin LF"

# Tarayici acilmasin; baska bir Kovan'la cakismasin diye ayri port; gelistiricinin ayarlari karismasin
$env:KOVAN_TARAYICI_ACMA = '1'
$env:KOVAN_PORT = "$port"
Remove-Item Env:KOVAN_AYAR -ErrorAction SilentlyContinue
Remove-Item Env:KOVAN_MOTOR -ErrorAction SilentlyContinue

# --- Kurulum ve derleme: Kovan'i acmadan
$ilk = Cmd-Calistir $kovan 'Baslat.cmd hazirla'
Denet 'hazirla: paketler kuruldu, arayuz derlendi' ($ilk.kod -eq 0) (Son-Satirlar $ilk.cikti)
Denet 'Git for Windows bash bulundu (uyari yok)' ($ilk.cikti -cnotmatch 'UYARI: ') (Son-Satirlar $ilk.cikti)
$damga = if (Test-Path "$kovan\node_modules\.kovan-kurulum") { Get-Content "$kovan\node_modules\.kovan-kurulum" -Raw } else { '' }
Denet 'Kurulum damgasi bu makinenin' ($damga -match '^win32-') $damga
Denet 'Arayuz derlendi' (Test-Path "$kovan\arayuz\dist\index.html")

$ikinci = Cmd-Calistir $kovan 'Baslat.cmd hazirla'
Denet 'Ikinci kosuda yeniden kurmuyor ve derlemiyor' ($ikinci.kod -eq 0 -and $ikinci.cikti -notmatch 'kuruluyor' -and $ikinci.cikti -notmatch 'derleniyor') (Son-Satirlar $ikinci.cikti)

# --- Kovan'i ac (deneme modu: model cagrilmaz)
$surec = Start-Process cmd.exe -ArgumentList '/c', 'Baslat.cmd --deneme > baslat.log 2>&1' -WorkingDirectory $kovan -PassThru -WindowStyle Hidden
$adres = "http://127.0.0.1:$port"
$hazir = $false
$durum = $null
for ($i = 0; $i -lt 120 -and -not $hazir; $i++) {
    Start-Sleep -Seconds 1
    try { $durum = Invoke-RestMethod "$adres/api/durum" -TimeoutSec 3; $hazir = $true } catch { }
}
Denet 'Baslat.cmd ile Kovan acildi' $hazir "$i sn"

try {
    if ($hazir) {
        Denet 'Surum bildiriliyor' ([bool]$durum.surum) "$($durum.surum)"
        Denet 'Deneme motoru hazir' ($durum.motorlar.deneme.hazir -eq $true)
        Denet 'Varsayilan mod deneme (arguman Kovan''a gecti)' ($durum.varsayilan_motor -eq 'deneme') "$($durum.varsayilan_motor)"
        $sayfa = Invoke-WebRequest "$adres/" -UseBasicParsing
        Denet 'Arayuz sunuluyor' ($sayfa.Content -match 'id="kok"')

        # Kovan acikken ikinci kez baslatma: yenisini acmaz, haber verip cikar
        $tekrar = Cmd-Calistir $kovan 'Baslat.cmd' 120
        Denet 'Acikken ikinci baslatma: zaten calisiyor' ($tekrar.kod -eq 0 -and $tekrar.cikti -match 'Kovan zaten') (Son-Satirlar $tekrar.cikti)

        # Bir isi bastan sona sur (deneme modu): harita, is karti, kirmizi test, kod, yama, kabul. Testleri Kovan bash ile kosar;
        # calisma klasoru bosluklu ve Turkce harfli yoldadir. Betik kendi denetimlerini satir satir yazar.
        & node "$kovan\ci\is-dene.mjs" $adres "$kovan\ornekler\proje-ornek"
        Denet 'Bir is bastan sona kostu (ci/is-dene.mjs)' ($LASTEXITCODE -eq 0) "cikis kodu $LASTEXITCODE"
    }
} finally {
    if ($surec -and -not $surec.HasExited) { taskkill /T /F /PID $surec.Id 2>&1 | Out-Null }
    Port-Bosalsin
}

# --- Node'u arama. Degiskenler baslaticiyi cagiran cmd'nin icinde ayarlanir: PowerShell'de ayarlanan ProgramFiles,
#     gizli pencereyle baslatilan cmd'ye gecmiyor (ilk kosuda goruldu; baslatici Node'u yine Program Files'ta buldu).
#     "hazirla" kipi Kovan'i acmaz ve tus beklemez; denetim tutmasa da is kilitlenmez.
function Sarmal-Calistir([string[]]$ayarlar) {
    $satirlar = @('@echo off') + $ayarlar + @('call Baslat.cmd hazirla')
    Set-Content -Path "$kovan\ci-sarmal.cmd" -Value ($satirlar -join "`r`n") -Encoding ascii -NoNewline
    return (Cmd-Calistir $kovan 'ci-sarmal.cmd' 300)
}
$yalinPath = 'set "PATH=%SystemRoot%\System32;%SystemRoot%"'

# PATH'te Node yok ama yaygin kurulum yerinde var (cift tiklayinca PATH eksik gelebilir): baslatici onu bulur
if (Test-Path "$env:ProgramFiles\nodejs\node.exe") {
    $yerinde = Sarmal-Calistir @($yalinPath)
    Denet 'PATH''te Node yokken yaygin kurulum yerinde bulunuyor' ($yerinde.cikti -notmatch 'Node\.js bulunamad') (Son-Satirlar $yerinde.cikti)
} else {
    Write-Host '[--] Program Files\nodejs yok; yaygin kurulum yeri denetimi atlandi'
}

# Node hicbir yerde yok: anlasilir mesaj, hata kodu
$nodesuz = Sarmal-Calistir @('set "ProgramFiles=%SystemDrive%\kovan-test-yok"', 'set "LOCALAPPDATA=%SystemDrive%\kovan-test-yok"', $yalinPath)
Denet 'Node yokken anlasilir mesaj ve hata kodu' ($nodesuz.kod -ne 0 -and $nodesuz.cikti -match 'Node\.js bulunamad') "kod $($nodesuz.kod): $(Son-Satirlar $nodesuz.cikti)"
Remove-Item "$kovan\ci-sarmal.cmd" -ErrorAction SilentlyContinue

# --- Zip acilmadan calistirma: baslatici tek basina, proje dosyalari yaninda degil (hata mesajindan sonraki "pause" icin girdi verilir)
$yalniz = Join-Path $taban 'yalniz baslatici'
New-Item -ItemType Directory -Force $yalniz | Out-Null
Copy-Item "$kovan\Baslat.cmd" $yalniz
$zip = Cmd-Calistir $yalniz 'echo.| Baslat.cmd' 120
Denet 'Zip acilmadan calistirilinca anlasilir mesaj' ($zip.cikti -match 'Proje dosyalar') (Son-Satirlar $zip.cikti)

Write-Host ''
if (Test-Path "$kovan\baslat.log") {
    Write-Host '--- baslat.log'
    Get-Content "$kovan\baslat.log" -Encoding utf8 | Select-Object -First 30 | Write-Host
    Copy-Item "$kovan\baslat.log" "$repo\baslat.log" -Force
}
if ($kalan -gt 0) { Write-Host "$kalan denetim KALDI."; exit 1 }
Write-Host 'Baslatici testi gecti.'
# Acik cikis kodu: yoksa GitHub, son calisan komutun kodunu (yukaridaki bilerek hata veren denemeler) adimin sonucu sayar.
exit 0
