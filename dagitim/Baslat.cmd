@echo off
rem Kovan'in kurulumsuz Windows paketinin baslaticisi. Cift tikla ya da komut isteminde: Baslat.cmd   (deneme modu: Baslat.cmd --deneme)
rem   Baslat.cmd denetle   paketin tam oldugunu ve paketteki Node'un calistigini dener; Kovan'i acmaz, hata olursa beklemeden cikar
rem Node paketin icindeki "node" klasorunde gelir: bilgisayarda Node, npm ya da internet gerekmez. Bu dosya hicbir sey kurmaz, npm cagirmaz.
rem Depodaki Baslat.cmd'nin (paketleri kuran, arayuzu derleyen baslatici) paket icin kisa hali. bash, port ve dis ayar bolumleri
rem iki dosyada ayni kalmali: sunucu/test/paket.test.ts sinar. Paketi ci/paketle.mjs uretir.
rem Dosya UTF-8 (BOM'suz) ve CRLF olmali; .gitattributes bunu korur.
setlocal EnableExtensions DisableDelayedExpansion
set "ESKI_CP="
for /f "tokens=2 delims=:." %%c in ('chcp') do set "ESKI_CP=%%c"
chcp 65001 >nul
title Kovan
set "MESAJ2="
set "DENETLE="
if /i "%~1"=="denetle" set "DENETLE=1"

rem Paket klasörüne geç. Klasör bir ağ paylaşımında olabilir: cd oraya geçemez, pushd geçici bir sürücü harfi bağlayarak geçer
pushd "%~dp0" 2>nul
if not "%errorlevel%"=="0" goto klasor_yok

rem Zip açılmadan içinden çalıştırılırsa Windows yalnızca bu dosyayı geçici bir klasöre çıkarır; paketin geri kalanı yanında olmaz
if not exist "node\node.exe" goto paket_yok
if not exist "uygulama\sunucu\src\index.ts" goto paket_yok
if not exist "uygulama\node_modules\tsx\dist\cli.mjs" goto paket_yok
if not exist "uygulama\arayuz\dist\index.html" goto paket_yok

rem Paketteki Node çalışıyor mu: kurumun güvenlik yazılımı tanımadığı programı engelleyebilir
"node\node.exe" -e "process.exit(0)" >nul 2>nul
if not "%errorlevel%"=="0" goto node_calismiyor

rem Buradan sonrası depodaki başlatıcıyla aynı yerden koşar: Kovan'ın klasörü. Node hep paketteki; PATH'teki başka bir Node'a bakılmaz
cd uygulama
set "NODE=..\node\node.exe"

rem Ajanların Bash aracı ve test betikleri bash ister: Git for Windows'un bash'i öne alınır (WSL'inki değil)
if exist "%ProgramFiles%\Git\bin\bash.exe" set "PATH=%ProgramFiles%\Git\bin;%PATH%"
if exist "%LOCALAPPDATA%\Programs\Git\bin\bash.exe" set "PATH=%LOCALAPPDATA%\Programs\Git\bin;%PATH%"
set "BASH_YOLU="
for /f "delims=" %%b in ('where bash 2^>nul') do if not defined BASH_YOLU set "BASH_YOLU=%%b"
if not defined BASH_YOLU goto bash_yok
if /i not "%BASH_YOLU:\System32\=%"=="%BASH_YOLU%" goto bash_wsl
if /i not "%BASH_YOLU:\WindowsApps\=%"=="%BASH_YOLU%" goto bash_wsl
goto bash_tamam
:bash_yok
echo.
echo   UYARI: bash bulunamadı. Kovan açılır, ama kod işlerinde testler koşmaz.
echo   bash, Git for Windows ile gelir; kurum bilgisayarında BT'den iste.
echo.
goto bash_tamam
:bash_wsl
echo.
echo   UYARI: bulunan bash WSL'in: %BASH_YOLU%
echo   Testler Windows'taki Node'u görmeyebilir. Git for Windows'un bash'i gerekir; kurum bilgisayarında BT'den iste.
echo.
:bash_tamam
if defined DENETLE goto hazir

if not defined KOVAN_PORT for /f "tokens=2 delims=: " %%p in ('findstr /b /l /c:"port:" kovan.yaml 2^>nul') do set "KOVAN_PORT=%%p"
if not defined KOVAN_PORT set "KOVAN_PORT=8765"
set "URL=http://127.0.0.1:%KOVAN_PORT%"

"%NODE%" -e "fetch(process.argv[1]+'/api/durum').then(()=>process.exit(0),()=>process.exit(1))" "%URL%" || goto calismiyor
echo Kovan zaten çalışıyor, tarayıcıda açıyorum: %URL%
if not defined KOVAN_TARAYICI_ACMA start "" "%URL%"
goto son
:calismiyor

rem Sunucu ayağa kalkınca tarayıcıyı aç (en çok 60 sn bekler). KOVAN_TARAYICI_ACMA tanımlıysa açmaz (otomatik denetim)
if not defined KOVAN_TARAYICI_ACMA start "" /b "%NODE%" -e "const u=process.argv[1];let n=0,a=0;const t=setInterval(()=>{if(++n>120)return clearInterval(t);fetch(u+'/api/durum').then(()=>{if(a++)return;clearInterval(t);require('child_process').spawn('cmd',['/c','start','',u],{stdio:'ignore'})},()=>{})},500)" "%URL%"

rem Dış ayar: KOVAN_AYAR verilmemişse kullanıcı klasöründeki .kovan\kovan.yaml varsa onu kullan (kurum LLM'i, anahtarın yeri, ajanlar)
if not defined KOVAN_AYAR if exist "%USERPROFILE%\.kovan\kovan.yaml" set "KOVAN_AYAR=%USERPROFILE%\.kovan\kovan.yaml"

"%NODE%" "node_modules\tsx\dist\cli.mjs" sunucu\src\index.ts %*
if not "%errorlevel%"=="0" pause
goto son

:hazir
for /f "delims=" %%v in ('%NODE% -v') do set "NODE_SURUM=%%v"
echo Paket tam: paketteki Node %NODE_SURUM% çalışıyor, Kovan açılmaya hazır.
goto son

:klasor_yok
set "MESAJ=Paket klasörüne geçilemedi. Zip dosyasını yerel diskte bir klasöre çıkar, oradaki Baslat.cmd dosyasına çift tıkla."
goto dur

:paket_yok
set "MESAJ=Paket dosyaları bu dosyanın yanında değil. Büyük olasılıkla Baslat.cmd, zip dosyası açılmadan içinden çalıştırıldı."
set "MESAJ2=Zip dosyasına sağ tıkla, Tümünü ayıkla de; sonra çıkan klasördeki Baslat.cmd dosyasına çift tıkla. Klasörü taşıdıysan node ve uygulama klasörlerini de birlikte taşı."
goto dur

:node_calismiyor
set "MESAJ=Paketteki Node çalıştırılamadı: node\node.exe"
set "MESAJ2=Kurumun güvenlik yazılımı engelliyor olabilir; BT'ye danış."
goto dur

:dur
echo.
echo %MESAJ%
if defined MESAJ2 echo %MESAJ2%
echo.
if not defined DENETLE pause
popd
if defined ESKI_CP chcp %ESKI_CP% >nul
endlocal
exit /b 1

:son
popd
if defined ESKI_CP chcp %ESKI_CP% >nul
endlocal
exit /b 0
