@echo off
setlocal EnableExtensions
chcp 65001 >nul 2>&1
set "BASE=%~dp0"
set "LOGO=%BASE%uygulama\assets\logo.png"

rem Kaynak logo yoksa Windows dosya secme ekranini ac.
if not exist "%LOGO%" (
  echo [BILGI] Mobil Garaj logonuzu bilgisayarinizdan secin.
  powershell -NoProfile -STA -ExecutionPolicy Bypass -File "%BASE%LOGO_SEC.ps1" -OutputPath "%LOGO%"
  if errorlevel 1 goto fail
)
if not exist "%LOGO%" (
  echo [HATA] Logo bulunamadi: uygulama\assets\logo.png
  goto fail
)

cd /d "%BASE%uygulama"
if errorlevel 1 goto fail

echo [1/4] Capacitor paketleri kuruluyor...
call npm install
if errorlevel 1 goto fail

if not exist "android\gradlew.bat" (
  echo [2/4] Android klasoru olusturuluyor...
  call npx cap add android
  if errorlevel 1 goto fail
) else (
  echo [2/4] Android klasoru zaten mevcut.
)

echo [3/4] Mobil Garaj logosundan Android ikonu olusturuluyor...
call npx --yes @capacitor/assets generate --android --iconBackgroundColor "#154D94" --splashBackgroundColor "#154D94"
if errorlevel 1 goto fail

cd /d "%BASE%"
echo [4/4] Render'a bagli APK olusturuluyor...
call "%BASE%APK_OLUSTUR.bat"
exit /b %errorlevel%
:fail
echo.
echo [HATA] Logo ekleme veya APK derleme tamamlanamadi.
pause
exit /b 1
