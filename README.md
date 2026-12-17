# INVISIBLE 👁️

**Işık Üniversitesi Şile Kampüsü için erişilebilirlik uygulaması**

INVISIBLE, Şile Kampüsü'nün içindeki ve çevresindeki erişilebilirlik engellerini görünür kılan bir mobil web uygulamasıdır (PWA). Öğrenciler, akademisyenler ve kampüs ziyaretçileri bu uygulamayla engelleri haritada işaretleyebilir, güvenli rotalar bulabilir ve farklı engel türlerini deneyimleyebilir.

> 🔗 **Canlı demo:** `https://pinar-isler.github.io/-nvisible/` (GitHub Pages açıldıktan sonra, kurulum aşağıda)

---

## Özellikler

### 🗺️ Kampüs haritası ve engel bildirimi
- Şile Kampüsü haritasında (OpenStreetMap) binalar, yurtlar, sosyal alanlar ve duraklar gösterilir.
- **Engel türleri:** rampa eksikliği, bozuk veya eğimli kaldırım, kılavuz çizgiyi kapatan engeller, görsel erişim eksiği, işitme erişimi eksiği, diğer.
- Haritaya dokunarak ya da harita merkezini kullanarak yeni engel bildirilir: başlık, açıklama, ciddiyet (düşük / orta / geçilemez) ve isteğe bağlı fotoğraf.
- Her bildirim **açık** veya **çözüldü** durumuyla takip edilir. Başka kullanıcılar “Ben de gördüm” diyerek doğrulayabilir, çözüldüğünde işaretleyebilir ya da yeniden açabilir.
- Durum ve türe göre filtreleme; harita kullanamayanlar için ekran okuyucu dostu **liste görünümü**.
- İşaretler yalnızca renge dayanmaz: her tür kendi simgesiyle, “çözüldü” durumu da ✓ işareti ve kesikli çerçeveyle gösterilir.

### 🧭 Erişilebilir rota ve ulaşım
- Binalar, yurtlar, sosyal alanlar, **kampüs servis durağı** ve **Şile yolundaki İETT durağı** arasında rota bulunur.
- Rota motoru (Dijkstra) her yol parçasının merdiven, eğim, zemin, kılavuz yüzey ve aydınlatma bilgisini kullanır:
  - ♿ **Tekerlekli sandalye:** merdivenler ve %8 üzeri eğimler tamamen dışlanır; bozuk ve çakıllı zemin cezalandırılır.
  - 🦯 **Görme engelli:** kılavuz yüzeyli ve aydınlık yollar tercih edilir.
  - 🧏 **İşitme engelli:** aydınlık ve görsel yönlendirmeli yollar tercih edilir.
  - 🚶 **Standart:** en kısa yol.
- **Açık engel bildirimleri rotayı etkiler.** Örneğin geçilemez bir rampa eksikliği, tekerlekli sandalye rotasını kapatır ve uygulama bunu açıkça söyler.
- Mesafe, tahmini süre, en dik eğim, en kısa yolla karşılaştırma, rota üzerindeki engeller ve **adım adım (sesli okunabilir) tarif**.

### ⚙️ Erişilebilirlik profili ve ayarlar
- Tekerlekli sandalye, görme engelli, işitme engelli ve standart profilleri. İlk açılışta profil seçilir ve uygun ayarlar otomatik açılır.
- **Büyük yazı**, **yüksek kontrast**, **görsel uyarılar** (ekran yanıp sönmesi ve titreşim), **rota tariflerini sesli okuma**, **sesten metne** (bildirim açıklamasını konuşarak yazma), **canlı altyazı**, **animasyonları azaltma** ve **disleksi dostu satır aralığı**.
- Klavye ile tam kullanım, “İçeriğe atla” bağlantısı, ARIA etiketleri, canlı bölgeler ve en az 44 px dokunma alanları.

### 👓 Empati modları
Tüm uygulama ekranı seçilen algı biçimiyle görüntülenir:
- 🌫️ **Bulanık görme** (şiddet ayarlı)
- 🔴🟢🔵⚫ **Renk körlüğü:** protanopi, döteranopi, tritanopi, akromatopsi
- ⭕ **Tünel görüşü:** parmağını ya da imleci takip eden dar görüş alanı (şiddet ayarlı)

Her mod kısa bir açıklama ve bir mini görevle birlikte gelir.

### ⭐ Etki puanı
| Eylem | Puan |
|---|---|
| Yeni engel bildirimi | +10 |
| Bildirime fotoğraf ekleme | +5 |
| Başka bir bildirimi doğrulama | +2 |
| Bir engelin çözüldüğünü işaretleme | +15 |
| Erişilebilir rota oluşturma (günde en fazla 3) | +1 |
| Tüm empati modlarını deneme | +20 |

Seviyeler (Gözlemci → Farkındalık Gönüllüsü → Erişim Savunucusu → Kampüs Elçisi → Değişim Öncüsü), 8 rozet, kampüs sıralaması ve kampüs istatistikleri (açık/çözülen engel, çözüm oranı).

---

## Telefonda kullanma

1. Canlı demo bağlantısını telefonda aç.
2. **iPhone (Safari):** Paylaş → *Ana Ekrana Ekle*. **Android (Chrome):** ⋮ menüsü → *Uygulamayı yükle*.
3. INVISIBLE artık ana ekranda bir uygulama gibi açılır; uygulama kabuğu çevrimdışı da çalışır.

## GitHub Pages ile yayınlama (bir kez)

Depo sahibi şunu yapmalı:

1. Depoda **Settings → Pages** bölümüne gir.
2. **Source:** *Deploy from a branch*, **Branch:** `main`, klasör: `/ (root)` seç ve **Save**'e bas.
3. Bir iki dakika sonra uygulama `https://pinar-isler.github.io/-nvisible/` adresinde açılır.

## Bilgisayarda çalıştırma

Derleme adımı yok, saf HTML/CSS/JavaScript:

```bash
git clone https://github.com/pinar-isler/-nvisible.git
cd -- -nvisible
python3 -m http.server 8000
# tarayıcıda http://localhost:8000
```

## Proje yapısı

```
index.html            Uygulama iskeleti (5 sekme, diyaloglar)
css/style.css         Tasarım, yüksek kontrast / büyük yazı temaları
js/data.js            Kampüs yerleri, yol ağı, engel türleri, örnek bildirimler
js/store.js           localStorage tabanlı veri deposu
js/a11y.js            Ayarlar, görsel uyarılar, sesli okuma, sesten metne
js/routing.js         Profil tabanlı erişilebilir rota motoru (Dijkstra)
js/map.js             Leaflet harita katmanları
js/empathy.js         Empati modları
js/impact.js          Etki puanı, seviyeler, rozetler, sıralama
js/app.js             Arayüz mantığı
sw.js                 Çevrimdışı önbellek (service worker)
vendor/leaflet/       Leaflet 1.9.4 (BSD-2 lisansı)
```

## Kampüs verisini güncelleme

`js/data.js` içindeki konumlar Şile Kampüsü çevresine **temsili** olarak yerleştirilmiştir. Gerçek bina girişlerini sahada ölçüp güncellemek için:

- `PLACES` listesindeki her yerin `at(x, y)` değeri, kampüs merkezine göre **doğuya x metre, kuzeye y metre** demektir. İstersen doğrudan `lat`/`lng` de yazabilirsin.
- `EDGES` listesi yürüme yollarıdır: her parçaya `stairs`, `slope` (%), `surface` (`good` / `rough` / `gravel`), `tactile`, `lit` bilgisi girilir. Rota motoru bu bilgileri kullanır.
- Kampüste bir yürüyüşle girişleri, rampaları ve eğimleri ölçmek bu projenin en değerli saha çalışması olacaktır.

## Veri ve gizlilik

Bu sürüm bütün bildirimleri **yalnızca kullanıcının kendi cihazında** (localStorage) saklar; sunucuya veri gönderilmez. Profil sekmesinden veriler JSON olarak dışa aktarılabilir.

**Sonraki adım (ortak veri):** Bildirimlerin tüm kullanıcılar arasında paylaşılması için `js/store.js` içindeki kaydetme/yükleme işlevleri Firebase Firestore veya Supabase gibi bir servise bağlanabilir. Çözüldü onayı için kampüs yönetiminden yetkili bir “moderatör” rolü eklenmesi önerilir.

## Kullanılan teknolojiler

- Saf HTML, CSS ve JavaScript (framework yok)
- [Leaflet](https://leafletjs.com/) ve [OpenStreetMap](https://www.openstreetmap.org/) harita verisi
- Web Speech API (sesli okuma ve sesten metne), Geolocation API, Vibration API
- Progressive Web App (manifest ve service worker)

---

*Işık Üniversitesi Şile Kampüsü sosyal sorumluluk projesi.*
