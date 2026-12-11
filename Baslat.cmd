@echo off
rem Kovan baslaticisi (Windows). Cift tikla ya da komut isteminde: Baslat.cmd   (deneme modu: Baslat.cmd --deneme)
rem   Baslat.cmd hazirla   yalnizca paketleri kurar ve arayuzu derler; Kovan'i acmaz, hata olursa beklemeden cikar
rem Mac'teki Baslat.command'in karsiligi. Dosya UTF-8 (BOM'suz) ve CRLF olmali; .gitattributes bunu korur.
setlocal EnableExtensions DisableDelayedExpansion
set "ESKI_CP="
for /f "tokens=2 delims=:." %%c in ('chcp') do set "ESKI_CP=%%c"
chcp 65001 >nul
title Kovan
set "MESAJ2="
set "HAZIRLA="
if /i "%~1"=="hazirla" set "HAZIRLA=1"

rem Proje klasörüne geç. Klasör bir ağ paylaşımında olabilir: cd oraya geçemez, pushd geçici bir sürücü harfi bağlayarak geçer
pushd "%~dp0" 2>nul
if not "%errorlevel%"=="0" goto klasor_yok

rem Zip açılmadan içinden çalıştırılırsa Windows yalnızca bu dosyayı geçici bir klasöre çıkarır; proje dosyaları yanında olmaz
if not exist "package.json" goto proje_yok
if not exist "sunucu\src\index.ts" goto proje_yok

rem Node: PATH'te yoksa yaygın kurulum yerlerine bak
where node >nul 2>nul || set "PATH=%ProgramFiles%\nodejs;%LOCALAPPDATA%\Programs\nodejs;%PATH%"
where node >nul 2>nul && goto node_var
set "MESAJ=Node.js bulunamadı. Kovan için Node.js 22 LTS gerekli: kurum bilgisayarında BT'den ya da yazılım kataloğundan iste, kendi bilgisayarında https://nodejs.org adresinden kur."
goto dur
:node_var
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit((a===20&&b>=19)||(a===22&&b>=12)||a>=23?0:1)" && goto node_tamam
for /f "delims=" %%v in ('node -v') do set "NODE_SURUM=%%v"
set "MESAJ=Node.js %NODE_SURUM% eski. Kovan için 20.19+ ya da 22.12+ gerekli; kurum bilgisayarında güncellemeyi BT'den iste."
goto dur
:node_tamam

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

rem Paketler: bir kerelik; package.json ya da kilit değişince, ya da node_modules başka bir işletim sisteminden geldiyse yeniden
node -e "const f=require('fs'),m='node_modules/.kovan-kurulum';let t=0;try{if(f.readFileSync(m,'utf8')===process.platform+'-'+process.arch)t=f.statSync(m).mtimeMs;else process.exit(1)}catch{process.exit(1)}process.exit(['package.json','package-lock.json'].some(x=>f.existsSync(x)&&f.statSync(x).mtimeMs>t)?1:0)" && goto paketler_tamam
echo Paketler kuruluyor (bir kerelik, internet gerekir)...
if exist package-lock.json (call npm ci --no-audit --no-fund --loglevel=error) else (call npm install --no-audit --no-fund --loglevel=error)
rem npm'in hata kodu eksi olabilir; "errorlevel 1" sınaması eksi kodu hata saymaz, o yüzden kod sıfırla karşılaştırılır
if not "%errorlevel%"=="0" goto paket_hatasi
node -e "require('fs').writeFileSync('node_modules/.kovan-kurulum',process.platform+'-'+process.arch)"
goto paketler_tamam
:paket_hatasi
set "MESAJ=Paket kurulumu başarısız. İnternet bağlantını ya da kurumun npm aynasını kontrol et: npm config get registry"
goto dur
:paketler_tamam

rem Arayüz: derlenmemişse ya da kaynağı derlemeden yeniyse derle
node -e "const f=require('fs'),p=require('path');let t;try{t=f.statSync('arayuz/dist/index.html').mtimeMs}catch{process.exit(1)}const yeni=y=>{const s=f.statSync(y);return s.isDirectory()?f.readdirSync(y).some(x=>yeni(p.join(y,x))):s.mtimeMs>t};process.exit(['arayuz/src','arayuz/index.html','vite.config.ts'].some(y=>f.existsSync(y)&&yeni(y))?1:0)" && goto arayuz_tamam
echo Arayüz derleniyor...
call npm run build --silent >nul
if not "%errorlevel%"=="0" goto arayuz_hatasi
goto arayuz_tamam
:arayuz_hatasi
set "MESAJ=Arayüz derlenemedi. Bu klasörde komut isteminde 'npm run build' çalıştırıp hatayı gör."
goto dur
:arayuz_tamam
if defined HAZIRLA goto hazir

if not defined KOVAN_PORT for /f "tokens=2 delims=: " %%p in ('findstr /b /l /c:"port:" kovan.yaml 2^>nul') do set "KOVAN_PORT=%%p"
if not defined KOVAN_PORT set "KOVAN_PORT=8765"
set "URL=http://127.0.0.1:%KOVAN_PORT%"

node -e "fetch(process.argv[1]+'/api/durum').then(()=>process.exit(0),()=>process.exit(1))" "%URL%" || goto calismiyor
echo Kovan zaten çalışıyor, tarayıcıda açıyorum: %URL%
if not defined KOVAN_TARAYICI_ACMA start "" "%URL%"
goto son
:calismiyor

rem Sunucu ayağa kalkınca tarayıcıyı aç (en çok 60 sn bekler). KOVAN_TARAYICI_ACMA tanımlıysa açmaz (otomatik denetim)
if not defined KOVAN_TARAYICI_ACMA start "" /b node -e "const u=process.argv[1];let n=0,a=0;const t=setInterval(()=>{if(++n>120)return clearInterval(t);fetch(u+'/api/durum').then(()=>{if(a++)return;clearInterval(t);require('child_process').spawn('cmd',['/c','start','',u],{stdio:'ignore'})},()=>{})},500)" "%URL%"

rem Dış ayar: KOVAN_AYAR verilmemişse kullanıcı klasöründeki .kovan\kovan.yaml varsa onu kullan (kurum LLM'i, anahtarın yeri, ajanlar)
if not defined KOVAN_AYAR if exist "%USERPROFILE%\.kovan\kovan.yaml" set "KOVAN_AYAR=%USERPROFILE%\.kovan\kovan.yaml"

if exist "node_modules\.bin\tsx.cmd" goto tsx_var
set "MESAJ=node_modules\.bin\tsx.cmd yok. node_modules klasörünü sil ve tekrar çift tıkla; paketler yeniden kurulur."
goto dur
:tsx_var
call "node_modules\.bin\tsx.cmd" sunucu\src\index.ts %*
if not "%errorlevel%"=="0" pause
goto son

:hazir
echo Hazır: paketler kurulu, arayüz derlendi.
goto son

:klasor_yok
set "MESAJ=Proje klasörüne geçilemedi. Zip dosyasını yerel diskte bir klasöre çıkar, oradaki Baslat.cmd dosyasına çift tıkla."
goto dur

:proje_yok
set "MESAJ=Proje dosyaları bu dosyanın yanında değil. Büyük olasılıkla Baslat.cmd, zip dosyası açılmadan içinden çalıştırıldı."
set "MESAJ2=Zip dosyasına sağ tıkla, Tümünü ayıkla de; sonra çıkan klasördeki Baslat.cmd dosyasına çift tıkla."
goto dur

:dur
echo.
echo %MESAJ%
if defined MESAJ2 echo %MESAJ2%
echo.
if not defined HAZIRLA pause
popd
if defined ESKI_CP chcp %ESKI_CP% >nul
endlocal
exit /b 1

:son
popd
if defined ESKI_CP chcp %ESKI_CP% >nul
endlocal
exit /b 0
