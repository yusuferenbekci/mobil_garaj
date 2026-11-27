# GitHub'da Public yayın öncesi kontrol

- [ ] `.env`, DB parolası, Groq API anahtarı, imzalama `.jks/.keystore` anahtarı, gerçek kullanıcı bilgileri ve veritabanı yedekleri repoda **ve commit geçmişinde** yok.
- [ ] Daha önce ekran görüntülerinde veya GitHub'da görünen anahtarlar ve şifreler iptal edilip yenilendi.
- [ ] `node scripts/check-public.mjs` komutu temiz sonuç verdi; gizli bilgilerin bulunmadığı ayrıca elle kontrol edildi.
- [ ] Render'ın environment ayarları ve TiDB bağlantısı çalışıyor. Test hesabıyla giriş / araç işlemleri doğrulandı.
- [ ] Android APK gerçek HTTPS adresine bağlı; mobil internet üzerinden açıldı ve farklı kullanıcıların garajları ayrıldı.
- [ ] PDF kaydetme, açma ve paylaşma gerçek Android telefonda kontrol edildi.
- [ ] GitHub README, ekran görüntüleri (kişisel veri yok) ve Releases sayfası düzenlendi.
- [ ] Genel dağıtıma çıkacak APK debug değil, kendi anahtarınızla imzalanmış **release** sürümü.
- [ ] Gerçek kullanıcılar için gizlilik bildirimi, veri silme, yedekleme ve kullanım sınırları değerlendirildi.

## Yeni repo olarak yükleme

GitHub → New repository → yeni ad (örn. `mobil-garaj-open-source`). İlk başta **Private** oluşturun, klasörün **içindeki** dosyaları yükleyin. `sunucu/` ve `uygulama/` depo kökünde görünmeli. Hazırlık kontrolünden sonra **Settings → General → Danger Zone → Change visibility** ile Public yapabilirsiniz. APK'yı **Releases** bölümüne ayrıca ekleyin.

GitHub'ın web yükleme arayüzü `.gitignore` kurallarını her durumda otomatik uygulamayabilir. Yalnızca bu temiz paket içindeki dosyaları yükleyin. **ZIP'i tek dosya olarak depoya yüklemek** kaynak kodlarının rahat incelenmesini engeller.

**GitHub deposu herkese açıldığında Render, otomatik olarak kapanmaz veya açılmaz.** Sunucu/DB yönetimi ayrı hizmetlerdir. Yeni repo için Render'a GitHub bağlantısı değiştirilecekse servis ayarlarında ilgili repository'yi yeniden bağlamanız gerekir; eski depoyu silmeden önce bu bağlantıyı doğrulayın.
