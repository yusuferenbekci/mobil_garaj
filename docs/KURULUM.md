# Mobil Garaj'ı kendi bilgisayarında çalıştırma

Başlangıç için **Node.js 22**, MySQL 8 veya MySQL uyumlu TiDB, Android uygulaması için **Android Studio + JDK 21** gerekir.

## 1. Veritabanı

Yeni ve boş bir MySQL/TiDB veritabanında `sunucu/schema_cloud.sql` dosyasının içeriğini çalıştırın. TiDB SQL Editor'de birden fazla SQL komutu yapıştırıldığında tümünü seçip çalıştırmak gerekebilir. Veritabanı adı varsayılan `mobil_garaj`dır.

`sunucu/sql_kurulum.sql` eski yerel kurulum şemasıdır; bulut şemasının yerine *veya* ikinci kez otomatik uygulanmamalıdır.

## 2. Backend

`sunucu/.env.example` dosyasını `sunucu/.env` adıyla kopyalayın ve kendi bilgilerinizi girin. **`.env` dosyasını GitHub'a yüklemeyin.**

```bash
cd sunucu
npm ci
npm start
```

Gerekli örnek değerler:

```dotenv
NODE_ENV=development
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=mobil_garaj
DB_SSL=false
CAR_CATALOG_AUTO_UPDATE=0
GROQ_API_KEY=
```

Yerel testte `http://localhost:3000` adresini açın. `GET /api/health` servis sürecinin ayakta olduğunu gösterir; **tek başına veritabanı bağlantısını doğrulamaz**. Bunu test hesabı oluşturup giriş yaparak doğrulayın.

## 3. Cloud / Render

GitHub deposundan Render Web Service oluşturun: **Root Directory:** `sunucu`, **Build:** `npm ci`, **Start:** `npm start`. TiDB bağlantısını Render'ın **Environment** bölümüne girin:

```dotenv
NODE_ENV=production
NODE_VERSION=22
DB_HOST=TiDB_CONNECT_HOST
DB_PORT=4000
DB_USER=TiDB_CONNECT_USERNAME
DB_PASSWORD=TiDB_CONNECT_PASSWORD
DB_NAME=mobil_garaj
DB_SSL=true
CAR_CATALOG_AUTO_UPDATE=0
GROQ_API_KEY=KENDI_GIZLI_ANAHTARIN
PUBLIC_BASE_URL=https://SENIN-ADRESIN.onrender.com
```

`PUBLIC_BASE_URL` alanı gerçek Render HTTPS origin adresi olmalıdır. Hiçbir örnek parola çalışır parola değildir. TiDB bağlantısı TLS gerektirir; bağlantı ve izinlerini TiDB panelinden kontrol edin. Render'ın verdiği `PORT` değerini elle sabitlemeyin.

**Render Free kesintisiz 7/24 açık kalmaz:** Boşta uyur, istek geldiğinde yeniden başlar; limit/ağ/hizmet sorunlarında erişilemeyebilir. Sürekli açık servis gerekiyorsa uygun ücretli plan veya başka barındırıcı değerlendirin.

## 4. Android APK

[Android APK oluşturma rehberi](APK.md) üzerinden `SUNUCU_ADRESI.txt` dosyasına gerçek HTTPS adresinizi ekleyin. APK içine API anahtarı veya veritabanı şifresi koymayın; bunlar yalnızca backend ortam değişkenleridir.

### Güvenlik notu

Bu kaynak kodunu Public yapmak canlı servisi otomatik olarak güvenli hale getirmez. Gerçek kullanıcılara açmadan önce erişim kontrolü, kötüye kullanım sınırları, veri silme/geri yükleme, bağımsız güvenlik testi ve gizlilik bildirimini değerlendirmeniz gerekir.
