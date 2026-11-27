@echo off
setlocal EnableExtensions
chcp 65001 >nul 2>&1
set "BASE=%~dp0"

echo =================================================
echo   MOBIL GARAJ - ANDROID APK OLUSTURUCU (DUZELTILDI)
echo =================================================
echo.

rem -------------------------------------------------
rem Java 21: Capacitor 8 uses Java source release 21.
rem Java 17 is too old; Java 25 is too new for Gradle 8.14.3.
rem Find installed Temurin / Java / Microsoft JDK 21.
rem -------------------------------------------------
set "JDK21="
for /d %%J in ("%ProgramFiles%\Eclipse Adoptium\jdk-21*") do if exist "%%~fJ\bin\java.exe" set "JDK21=%%~fJ"
if not defined JDK21 for /d %%J in ("%ProgramFiles%\Java\jdk-21*") do if exist "%%~fJ\bin\java.exe" set "JDK21=%%~fJ"
if not defined JDK21 for /d %%J in ("%ProgramFiles%\Microsoft\jdk-21*") do if exist "%%~fJ\bin\java.exe" set "JDK21=%%~fJ"
if not defined JDK21 if defined JAVA_HOME if exist "%JAVA_HOME%\bin\java.exe" if exist "%JAVA_HOME%\release" (
  findstr /i /c:"JAVA_VERSION=\"21." "%JAVA_HOME%\release" >nul && set "JDK21=%JAVA_HOME%"
)
if not defined JDK21 (
  echo [HATA] Java 21 JDK bulunamadi.
  echo Java 17 bu proje icin yetersiz, Java 25 ise Gradle ile uyumsuz.
  echo Temurin JDK 21 kurulu olmali: https://adoptium.net/temurin/releases/?version=21
  goto fail
)
if not exist "%JDK21%\bin\javac.exe" (
  echo [HATA] Java 21 JDK yerine JRE bulundu. JDK 21 kurun.
  goto fail
)
set "JAVA_HOME=%JDK21%"
set "PATH=%JAVA_HOME%\bin;%PATH%"
echo [OK] Java 21: %JAVA_HOME%
"%JAVA_HOME%\bin\java.exe" -version
if errorlevel 1 goto fail
echo.

rem -------------------------------------------------
rem SDK path: SDK Location not found error fix.
rem -------------------------------------------------
set "SDK_DIR="
if defined ANDROID_HOME if exist "%ANDROID_HOME%\platforms\" set "SDK_DIR=%ANDROID_HOME%"
if not defined SDK_DIR if defined ANDROID_SDK_ROOT if exist "%ANDROID_SDK_ROOT%\platforms\" set "SDK_DIR=%ANDROID_SDK_ROOT%"
if not defined SDK_DIR if exist "%LOCALAPPDATA%\Android\Sdk\platforms\" set "SDK_DIR=%LOCALAPPDATA%\Android\Sdk"
if not defined SDK_DIR if exist "%USERPROFILE%\AppData\Local\Android\Sdk\platforms\" set "SDK_DIR=%USERPROFILE%\AppData\Local\Android\Sdk"
if not defined SDK_DIR (
  echo [HATA] Android SDK ya da Android SDK Platforms bulunamadi.
  echo.
  echo Android Studio acin ^> Welcome ekraninda More Actions ^> SDK Manager.
  echo 'Android SDK Location' yolunu kontrol edin.
  echo 'SDK Platforms' sekmesinde bir Android SDK Platform kurun.
  echo 'SDK Tools' sekmesinde Android SDK Build-Tools ve Platform-Tools kurun.
  echo Apply ^> OK adimlarini tamamlayin; sonra bu dosyayi tekrar acin.
  echo.
  echo SDK'yi baska konuma kurduysaniz, mevcut CMD'de once sunu yazabilirsiniz:
  echo set "ANDROID_HOME=C:\SDK_YOLUNUZ"
  echo sonra APK_OLUSTUR.bat calistirin.
  goto fail
)
set "ANDROID_HOME=%SDK_DIR%"
set "ANDROID_SDK_ROOT=%SDK_DIR%"
echo [OK] Android SDK: %SDK_DIR%
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [HATA] Node.js bulunamadi. https://nodejs.org/
  goto fail
)
if not exist "%BASE%uygulama\package.json" (
  echo [HATA] uygulama klasoru bulunamadi.
  echo Bu APK_OLUSTUR.bat dosyasini MobilGaraj_Android_Hazir klasorune koyun.
  goto fail
)
cd /d "%BASE%uygulama"
if errorlevel 1 goto fail

echo [BILGI] HTTPS sunucu adresi kontrol ediliyor...
call node scripts\set-api-url.js
if errorlevel 1 goto fail

echo [1/4] Capacitor paketleri kontrol ediliyor...
call npm install
if errorlevel 1 goto fail
rem PDF library is bundled locally in the APK; internet is not required at report time.
if not exist "node_modules\html2pdf.js\dist\html2pdf.bundle.min.js" (
 echo [HATA] PDF kutuphanesi kurulamadi: html2pdf.js
 goto fail
)
if not exist "www\vendor" mkdir "www\vendor"
copy /Y "node_modules\html2pdf.js\dist\html2pdf.bundle.min.js" "www\vendor\html2pdf.bundle.min.js" >nul
if errorlevel 1 goto fail
echo [OK] PDF kutuphanesi APK icerigine eklendi.
if not exist "android\gradlew.bat" (
  echo [2/4] Android projesi olusturuluyor...
  call npx cap add android
  if errorlevel 1 goto fail
) else (
  echo [2/4] Mevcut Android projesi kullaniliyor.
)

echo [BILGI] Secilen logo baglanti ekranina kopyalaniyor...
call node scripts\prepare-connection-logo.js
if errorlevel 1 goto fail

echo [3/4] Web dosyalari Android'e kopyalaniyor...
call npx cap sync android
if errorlevel 1 goto fail

echo [BILGI] Android PDF kaydet/ac/paylas eklentisi kuruluyor...
call node scripts\install-native-pdf.js
if errorlevel 1 goto fail

rem Android Gradle Plugin accepts forward-slash Windows paths in local.properties.
set "SDK_PROP=%SDK_DIR:\=/%"
> "android\local.properties" echo sdk.dir=%SDK_PROP%
if errorlevel 1 goto fail
echo [OK] Android SDK yolu android\local.properties dosyasina kaydedildi.

echo [4/4] Debug APK derleniyor...
echo [BILGI] Gradle icin JAVA_HOME=%JAVA_HOME%
cd /d "%BASE%uygulama\android"
if errorlevel 1 goto fail
call gradlew.bat assembleDebug
if errorlevel 1 goto fail
cd /d "%BASE%uygulama"
if not exist "android\app\build\outputs\apk\debug\app-debug.apk" goto fail
copy /Y "android\app\build\outputs\apk\debug\app-debug.apk" "%BASE%MobilGaraj-test.apk" >nul
if errorlevel 1 goto fail
echo.
echo =================================================
echo BASARILI! APK: %BASE%MobilGaraj-test.apk
echo =================================================
pause
exit /b 0

:fail
echo.
echo Derleme tamamlanamadi. Yukaridaki ilk [HATA] mesajini kontrol edin.
pause
exit /b 1
