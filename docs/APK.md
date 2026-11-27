# Android APK oluşturma (Windows)

1. **Node.js 22**, **JDK 21** ve **Android Studio/Android SDK** yükleyin.
2. `SUNUCU_ADRESI.txt` içine tek satır olarak `https://...` biçimindeki **kendi API URL'nizi** yazın. Public HTTPS origin olmalı, yerel IP olmamalıdır.
3. Logo eklemek için kökte `LOGO_EKLE_VE_APK_YAP.bat` dosyasını çalıştırın; logoyu dosya seçicisinden seçin. Logo yoksa `APK_OLUSTUR.bat` doğrudan çalışır.
4. Derleme başarılıysa kök klasörde `MobilGaraj-test.apk` oluşur. Bu **debug/test APK'sıdır**.
5. Telefonunda giriş, araç ekleme, PDF indirme/açma/paylaşma, mobil veri ve Wi-Fi bağlantılarını test edin. Backend çalışmıyorsa APK kendi başına veritabanı/AI hizmetini sağlamaz.

## Herkese açık APK paylaşmak

İşlevsel testler bitince Android Studio'da oluşan `uygulama/android` projesini açıp **Build → Generate Signed App Bundle / APK** (menü adı sürüme göre değişebilir) üzerinden **APK** seçerek kendi imzalama anahtarınızla **release APK** üretin. İmzalama anahtarını (`.jks` / `.keystore`) GitHub'a yüklemeyin ve güvenli yedekleyin. APK'yı GitHub'da **Releases** kısmına ekleyin.

APK'ların farklı sürümleriyle güncelleme yapabilmek için aynı `applicationId` ve aynı imzalama anahtarı gerekir. Debug APK'dan release APK'ya geçişte Android, mevcut kurulumu kaldırmayı gerektirebilir; **uygulamayı silmek yerel oturumu da silebilir**.

**Not:** Bu repo içinde hazır APK ve gerçek logo görseli bulunmaz; kişisel logonuzu seçerek ikonu derleyebilirsiniz.
