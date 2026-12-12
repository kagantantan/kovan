# Kurulumsuz Windows paketini (paket\kovan-windows.zip; ci/paketle.mjs uretir) gercek bir Windows makinesinde uctan uca dener
# (GitHub'in Windows makinesi):
#   zip'i bosluklu ve Turkce harfli bir klasore acar; icinde Node, bagimliliklar ve baslatici var, gelistirme araclari yok,
#   "Baslat.cmd denetle" paketin tam oldugunu soyler (PATH'te Node yokken),
#   PATH'te Node yokken "Baslat.cmd --deneme" Kovan'i acar: durum, deneme motoru, arayuz; Kovan paketteki Node ile calisir,
#   PATH'te baska bir Node varken de paketteki Node kullanilir; acikken ikinci baslatma "zaten calisiyor" der,
#   paketten acilan Kovan'da bir is bastan sona kosar (ci/is-dene.mjs: harita, is karti, kirmizi test, kod, yama, dene, kabul),
#   zip acilmadan calistirilinca ve paketteki Node calismayinca anlasilir mesaj ve hata kodu gelir.
# Elle (Windows'ta, PowerShell 7):  node ci\paketle.mjs   sonra   pwsh -File ci\windows-paket-test.ps1
# Dosya ASCII'dir. Baslaticinin Turkce mesajlari ASCII parcalariyla aranir (kod sayfasi farki sonucu degistirmesin diye);
# aranan her parcanin dagitim/Baslat.cmd'de gectigini sunucu/test/paket.test.ts sinar.
# Yardimci islevler ci/windows-baslat-test.ps1'dekilerle aynidir (o betik yesil; ortak dosyaya tasinmadi).
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
$repo = (Resolve-Path "$PSScriptRoot\..").Path
$port = 8796
$kalan = 0
$gecici = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { [IO.Path]::GetTempPath().TrimEnd('\') }

# Kalan denetimler ve beklenmeyen hatalar GitHub'da not olarak da gorunur (gunluk acilmadan okunabilsin diye).
function Not-Yaz([string]$duzey, [string]$metin) {
    $tek = ($metin -replace "`r", '' -replace "`n", '%0A')
    if ($tek.Length -gt 1500) { $tek = $tek.Substring(0, 1500) }
    Write-Host "::$duzey title=Paket testi::$tek"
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

# --- Zip'i ac: kullanici klasorlerinde bosluk ve Turkce harf olabilir
$zip = Join-Path $repo 'paket\kovan-windows.zip'
if (-not (Test-Path $zip)) { throw "Paket yok: $zip (once: node ci\paketle.mjs)" }
$taban = Join-Path $gecici ("Kullan{0}c{0} Klas{1}r{2}\Kovan Paketi" -f [char]0x131, [char]0xF6, [char]0xFC)
if (Test-Path $taban) { Remove-Item $taban -Recurse -Force }
New-Item -ItemType Directory -Force $taban | Out-Null
Expand-Archive -Path $zip -DestinationPath $taban -Force
$kovan = Join-Path $taban 'kovan'
$uyg = Join-Path $kovan 'uygulama'
Denet 'Zip acildi' (Test-Path "$kovan\Baslat.cmd") $kovan
$boyut = [math]::Round((Get-Item $zip).Length / 1MB)
Denet 'Zip boyutu makul' ($boyut -ge 10 -and $boyut -lt 200) "$boyut MB"
Denet 'Pakette Node ve lisansi var' ((Test-Path "$kovan\node\node.exe") -and (Test-Path "$kovan\node\LICENSE"))
$gereken = @('sunucu\src\index.ts', 'arayuz\dist\index.html', 'node_modules\tsx\dist\cli.mjs', 'node_modules\@esbuild\win32-x64\esbuild.exe',
    'kovan.yaml', 'ajanlar', 'akislar', 'ornekler\proje-ornek\package.json')
$eksik = @($gereken | Where-Object { -not (Test-Path (Join-Path $uyg $_)) })
Denet 'Pakette Kovan, derlenmis arayuz ve bagimliliklar var' ($eksik.Count -eq 0) ($eksik -join ', ')
$istenmeyen = @('node_modules\vite', 'node_modules\vitest', 'node_modules\typescript', 'calisma', 'sinav', 'sunucu\test', '.git', 'CLAUDE.md')
$fazla = @($istenmeyen | Where-Object { Test-Path (Join-Path $uyg $_) })
Denet 'Pakette gelistirme araclari, testler ve calisma klasoru yok' ($fazla.Count -eq 0) ($fazla -join ', ')
$beklenen = (Get-Content "$repo\package.json" -Raw | ConvertFrom-Json).version
$surumMetni = if (Test-Path "$kovan\SURUM.txt") { Get-Content "$kovan\SURUM.txt" -Raw } else { '' }
Denet 'SURUM.txt Kovan''in ve Node''un surumunu soyluyor' ($surumMetni.Contains("Kovan $beklenen") -and $surumMetni -match 'Node v\d+\.\d+\.\d+ \(win32-') (($surumMetni -split "`n" | ForEach-Object { $_.Trim() }) -join ' | ')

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

# PATH'ten Node'u cikarmak icin degisken, baslaticiyi cagiran cmd'nin icinde ayarlanir (ci/windows-baslat-test.ps1'de denenen yol).
function Sarmal-Yaz([string]$ad, [string]$komut) {
    $satirlar = @('@echo off', 'set "PATH=%SystemRoot%\System32;%SystemRoot%"', $komut)
    Set-Content -Path "$kovan\$ad" -Value ($satirlar -join "`r`n") -Encoding ascii -NoNewline
}
# Kovan'i kosturan node.exe surecleri: hepsi paketin "node" klasorunden mi?
function Node-Denet([string]$ad) {
    try {
        $nodelar = @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -match 'sunucu\\src\\index\.ts' })
        $disaridan = @($nodelar | Where-Object { "$($_.ExecutablePath)" -notlike '*\kovan\node\node.exe' })
        Denet $ad ($nodelar.Count -gt 0 -and $disaridan.Count -eq 0) "$($nodelar.Count) surec; disaridan: $(($disaridan | ForEach-Object { $_.ExecutablePath }) -join ', ')"
    } catch {
        Denet $ad $false "surecler okunamadi: $_"
    }
}
function Kovan-Bekle() {
    for ($n = 1; $n -le 120; $n++) {
        Start-Sleep -Seconds 1
        try { return @{ durum = (Invoke-RestMethod "$adres/api/durum" -TimeoutSec 3); sn = $n } } catch { }
    }
    return $null
}
$adres = "http://127.0.0.1:$port"

# --- Paket tam mi: Kovan'i acmadan, Node kurulu olmayan makinedeki gibi
Sarmal-Yaz 'ci-denetle.cmd' 'call Baslat.cmd denetle'
$denetle = Cmd-Calistir $kovan 'ci-denetle.cmd' 120
Denet 'denetle: paket tam (PATH''te Node yok)' ($denetle.kod -eq 0 -and $denetle.cikti -match 'Paket tam') (Son-Satirlar $denetle.cikti)
Denet 'Git for Windows bash bulundu (uyari yok)' ($denetle.cikti -cnotmatch 'UYARI: ') (Son-Satirlar $denetle.cikti)

# --- Node kurulu olmayan makine: PATH'te Node yok, Kovan yalnizca paketteki Node ile acilir
Sarmal-Yaz 'ci-ac.cmd' 'call Baslat.cmd --deneme'
$surec = Start-Process cmd.exe -ArgumentList '/c', 'ci-ac.cmd > baslat-nodesuz.log 2>&1' -WorkingDirectory $kovan -PassThru -WindowStyle Hidden
try {
    $acilis = Kovan-Bekle
    Denet 'PATH''te Node yokken paket Kovan''i acti' ($null -ne $acilis) "$($acilis.sn) sn"
    if ($acilis) {
        Denet 'Surum paketin surumu' ($acilis.durum.surum -eq $beklenen) "$($acilis.durum.surum)"
        Denet 'Deneme motoru hazir' ($acilis.durum.motorlar.deneme.hazir -eq $true)
        Denet 'Varsayilan mod deneme (arguman Kovan''a gecti)' ($acilis.durum.varsayilan_motor -eq 'deneme') "$($acilis.durum.varsayilan_motor)"
        $sayfa = Invoke-WebRequest "$adres/" -UseBasicParsing
        Denet 'Arayuz sunuluyor' ($sayfa.Content -match 'id="kok"')
        Node-Denet 'Kovan paketteki Node ile calisiyor'
    }
} finally {
    if ($surec -and -not $surec.HasExited) { taskkill /T /F /PID $surec.Id 2>&1 | Out-Null }
    Port-Bosalsin
}

# --- Node kurulu makine: baslatici yine paketteki Node'u kullanir. Is burada kosar: ornek projenin testleri (npm test)
#     kullanicinin kendi araclariyla, bash icinden calisir; paket onlari tasimaz.
$surec = Start-Process cmd.exe -ArgumentList '/c', 'Baslat.cmd --deneme > baslat.log 2>&1' -WorkingDirectory $kovan -PassThru -WindowStyle Hidden
try {
    $acilis = Kovan-Bekle
    Denet 'PATH''te baska Node varken paket Kovan''i acti' ($null -ne $acilis) "$($acilis.sn) sn"
    if ($acilis) {
        Node-Denet 'Baska Node varken de paketteki Node kullaniliyor'

        # Kovan acikken ikinci kez baslatma: yenisini acmaz, haber verip cikar
        $tekrar = Cmd-Calistir $kovan 'Baslat.cmd' 120
        Denet 'Acikken ikinci baslatma: zaten calisiyor' ($tekrar.kod -eq 0 -and $tekrar.cikti -match 'Kovan zaten') (Son-Satirlar $tekrar.cikti)

        # Bir isi bastan sona sur (deneme modu). Betik depodan, bu makinenin Node'uyla kosar; Kovan paketten acik.
        & node "$repo\ci\is-dene.mjs" $adres "$uyg\ornekler\proje-ornek"
        Denet 'Paketten acilan Kovan''da bir is bastan sona kostu (ci/is-dene.mjs)' ($LASTEXITCODE -eq 0) "cikis kodu $LASTEXITCODE"
        Denet 'Isler paketin icinde duruyor (uygulama\calisma)' (Test-Path "$uyg\calisma\F-001")
    }
} finally {
    if ($surec -and -not $surec.HasExited) { taskkill /T /F /PID $surec.Id 2>&1 | Out-Null }
    Port-Bosalsin
}
Remove-Item "$kovan\ci-denetle.cmd", "$kovan\ci-ac.cmd" -ErrorAction SilentlyContinue

# --- Zip acilmadan calistirma: baslatici tek basina, paketin geri kalani yaninda degil (hata mesajindan sonraki "pause" icin girdi verilir)
$yalniz = Join-Path $taban 'yalniz baslatici'
New-Item -ItemType Directory -Force $yalniz | Out-Null
Copy-Item "$kovan\Baslat.cmd" $yalniz
$acilmamis = Cmd-Calistir $yalniz 'echo.| Baslat.cmd' 120
Denet 'Zip acilmadan calistirilinca anlasilir mesaj ve hata kodu' ($acilmamis.kod -ne 0 -and $acilmamis.cikti -match 'Paket dosyalar') "kod $($acilmamis.kod): $(Son-Satirlar $acilmamis.cikti)"

# --- Paketteki Node calismiyor (guvenlik yazilimi engellemis gibi): yerine, bu argumanlarla hata koduyla cikan baska bir
#     Windows programi konur (whoami; girdi beklemez, pencere acmaz), sonra asil dosya geri alinir
Rename-Item "$kovan\node\node.exe" 'node.exe.asil'
try {
    Copy-Item "$env:SystemRoot\System32\whoami.exe" "$kovan\node\node.exe"
    $bozuk = Cmd-Calistir $kovan 'Baslat.cmd denetle' 120
    Denet 'Paketteki Node calismayinca anlasilir mesaj ve hata kodu' ($bozuk.kod -ne 0 -and $bozuk.cikti -match 'node\\node\.exe') "kod $($bozuk.kod): $(Son-Satirlar $bozuk.cikti)"
} finally {
    Remove-Item "$kovan\node\node.exe" -Force -ErrorAction SilentlyContinue
    Rename-Item "$kovan\node\node.exe.asil" 'node.exe'
}

Write-Host ''
$gunlukler = @('baslat-nodesuz.log', 'baslat.log') | Where-Object { Test-Path "$kovan\$_" }
foreach ($g in $gunlukler) {
    Write-Host "--- $g"
    Get-Content "$kovan\$g" -Encoding utf8 | Select-Object -First 30 | Write-Host
}
if ($gunlukler) { Get-Content ($gunlukler | ForEach-Object { "$kovan\$_" }) -Encoding utf8 | Set-Content "$repo\paket-baslat.log" -Encoding utf8 }
if ($kalan -gt 0) { Write-Host "$kalan denetim KALDI."; exit 1 }
Write-Host 'Paket testi gecti.'
# Acik cikis kodu: yoksa GitHub, son calisan komutun kodunu (yukaridaki bilerek hata veren denemeler) adimin sonucu sayar.
exit 0
