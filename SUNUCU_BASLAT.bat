@echo off
setlocal
cd /d "%~dp0sunucu"
where node >nul 2>&1
if errorlevel 1 (
 echo Node.js kurulu degil. https://nodejs.org
 pause
 exit /b 1
)
if not exist ".env" echo UYARI: .env dosyasi yok. Veritabani ve AI ayarlarini kontrol edin.
if not exist "node_modules" (
 call npm install
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
echo.
echo Bilgisayar IP adresini (IPv4) bulmak icin baska CMD penceresinde: ipconfig
echo Telefonda http://BILGISAYAR_IP:3000 adresini kullanin.
echo Bu pencere acik kalmali.
echo.
node server.js
pause
