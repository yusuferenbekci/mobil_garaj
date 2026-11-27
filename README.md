# 🚘 Mobil Garaj

**Araçlarını tek bir yerde yönetebileceğin Android ve web uygulaması.**

Mobil Garaj; araç bilgileri, kilometre, bakım geçmişi, muayene/sigorta tarihleri, ekspertiz ve kaza kayıtlarını takip etmek için geliştirilmiş kişisel bir projedir. Araç raporunu PDF olarak kaydedebilir, uygulama içindeki AI asistanını kullanabilirsin.

> **Durum:** Kaynak kodları paylaşılmıştır. Android APK dosyası ayrıca **Releases** bölümünde yayımlandığında doğrudan indirilebilir. Yayınlanmış bir APK yoksa kaynak kodlardan kendin oluşturabilirsin.

## Özellikler

- Kendi hesabın ve kişisel araç garajın
- Marka, model, yıl, motor ve kilometre bilgileri
- Bakım, kaza, muayene, sigorta ve ekspertiz kayıtları
- Android'de **İndirilenler** klasörüne PDF kaydetme, PDF'yi açma ve paylaşma
- Yapay zekâ asistanı (sunucuda Groq API anahtarı tanımlanmışsa)
- Ekran genişliğine uyarlanmış mobil tasarım, kayıtlı oturum
- İnternet bağlantısı uyarısı ve çevrim içi API'ye otomatik bağlanma

## Mimari

```text
Android (Capacitor + HTML/CSS/JS) ── HTTPS ──► Node.js / Express API (Render)
                                               ├──► TiDB Cloud (MySQL uyumlu)
                                               └──► Groq API (AI asistanı)
```

## Proje klasörleri

| Yol | Ne işe yarar? |
| --- | --- |
| `sunucu/` | Node.js / Express API, SQL şeması, araç kataloğu, testler |
| `uygulama/www/` | HTML, CSS, JavaScript ve mobil arayüz |
| `uygulama/native/` | Android PDF kaydetme / açma / paylaşma eklentisi |
| `uygulama/scripts/` | Android derleme yardımcıları |
| `APK_OLUSTUR.bat` | Windows üzerinde test APK'sı oluşturur |
| `LOGO_EKLE_VE_APK_YAP.bat` | Logo seçerek test APK'sı oluşturur |
| `SUNUCU_ADRESI.txt` | APK için herkese açık HTTPS API adresi (gizli bilgi değildir) |
| `docs/` | Kurulum, yayınlama ve güvenlik notları |

## Uygulamayı denemek

**Hazır APK:** GitHub sayfasındaki **Releases** bölümünü kontrol et. Uygulama Android içindir, iOS APK çalıştırmaz. GitHub'dan indirilen APK'nın ilk kurulumunda Android onay isteyebilir.

**Kaynak kodlardan kurmak:** [Kurulum rehberi](docs/KURULUM.md) ve [APK oluşturma](docs/APK.md).

**Web sürümü:** <https://mobil-garaj.onrender.com> — Ücretsiz sunucu boşta kaldığında uyur; ilk yanıt gecikebilir. Bağlantının çalışması, sunucu ve veritabanı hizmetlerinin etkin olmasına bağlıdır.

## Kullanılan teknolojiler

`HTML` · `CSS` · `JavaScript` · `Capacitor` · `Android (Java)` · `Node.js` · `Express` · `MySQL/TiDB Cloud` · `Groq API`

## Güvenlik ve sınırlamalar

- **API anahtarı, veritabanı parolası ve `.env` dosyası bu depoda bulunmaz.** `.env.example` yalnızca örnektir.
- API, oturum belirteci ve araç sahipliği denetimi uygular; ancak bunlar tek başına kapsamlı bir güvenlik denetimi anlamına gelmez.
- Kimlik doğrulama deneme sınırları bellek içindedir. Daha büyük ölçekli kullanım için merkezi hız sınırlama, kullanıcı verisi saklama/silme politikası, log/yedekleme ve bağımsız güvenlik incelemesi gerekir.
- Araç kataloğunda bazı motor verileri doğrulanmamış veya eksik olabilir. Bu nedenle motor verilerinin eksiksizliğini kontrol eden 1 test hâlen başarısızdır; eksik değeri uydurmak yerine boş bırakıyoruz. İlan fiyatı için doğrulanmamış rakam üretmek yerine ilgili arama bağlantısı verilir.
- Gizli bilgileri GitHub'a yüklemeyin ve başkalarının gerçek kullanıcı verileriyle izinsiz test yapmayın.

[Public repo hazırlık listesi](docs/PUBLIC_YAYIN_KONTROL.md) · [Güvenlik bildirimi](SECURITY.md)

*Bu repo bir kişisel/öğrenci projesidir. Gerçek şifreler, kullanıcı hesapları ve veritabanı kayıtları kaynak koduna dahil değildir.*
