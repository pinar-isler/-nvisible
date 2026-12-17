/*
 * INVISIBLE — Kampüs verisi
 *
 * NOT: Konumlar Işık Üniversitesi Şile Kampüsü çevresinde TEMSİLİ olarak yerleştirilmiştir.
 * Gerçek bina girişlerinin koordinatlarını sahada (ör. telefon GPS'i ile) ölçüp
 * aşağıdaki "x/y metre" değerlerini ya da doğrudan lat/lng değerlerini güncelleyin.
 */
(function (global) {
  'use strict';

  // Kampüs merkez noktası (yaklaşık)
  const CENTER = { lat: 41.1700, lng: 29.5620 };
  const M_PER_DEG_LAT = 111320;
  const M_PER_DEG_LNG = 111320 * Math.cos(CENTER.lat * Math.PI / 180);

  /** Merkeze göre doğu (x) / kuzey (y) metre ofsetini lat/lng'ye çevirir. */
  function at(x, y) {
    return { lat: +(CENTER.lat + y / M_PER_DEG_LAT).toFixed(6), lng: +(CENTER.lng + x / M_PER_DEG_LNG).toFixed(6) };
  }

  // Rota seçimlerinde görünen yerler
  const PLACES = [
    { id: 'iett', name: 'İETT Durağı (Şile yolu)', kind: 'stop', icon: '🚌', ...at(-40, -320),
      info: 'Şile – Kadıköy/Üsküdar hatları. Kampüs kapısına yürüme mesafesinde.' },
    { id: 'gate', name: 'Ana Kapı / Güvenlik', kind: 'gate', icon: '🚧', ...at(0, -250) },
    { id: 'shuttle', name: 'Kampüs Servis Durağı', kind: 'stop', icon: '🚐', ...at(55, -225),
      info: 'Şile merkez ve İstanbul servisleri buradan kalkar.' },
    { id: 'rector', name: 'Rektörlük ve İdari Bina', kind: 'building', icon: '🏛️', ...at(-85, -135) },
    { id: 'eng', name: 'Mühendislik ve Doğa Bilimleri', kind: 'building', icon: '🔬', ...at(95, -70) },
    { id: 'class', name: 'Derslik Binası', kind: 'building', icon: '🏫', ...at(-110, -10) },
    { id: 'lib', name: 'Kütüphane', kind: 'building', icon: '📚', ...at(15, 25) },
    { id: 'cafeteria', name: 'Yemekhane', kind: 'social', icon: '🍽️', ...at(110, 55) },
    { id: 'center', name: 'Öğrenci Merkezi ve Kafe', kind: 'social', icon: '☕', ...at(-25, 105) },
    { id: 'health', name: 'Sağlık Birimi', kind: 'building', icon: '🩺', ...at(60, 175) },
    { id: 'sports', name: 'Spor Alanı', kind: 'social', icon: '🏀', ...at(175, 150) },
    { id: 'dormF', name: 'Kız Öğrenci Yurdu', kind: 'dorm', icon: '🏠', ...at(-160, 185) },
    { id: 'dormM', name: 'Erkek Öğrenci Yurdu', kind: 'dorm', icon: '🏠', ...at(-70, 245) }
  ];

  // Yalnızca yol ağında kullanılan kavşaklar
  const JUNCTIONS = [
    { id: 'j1', ...at(0, -185) },
    { id: 'j2', ...at(0, -60) },
    { id: 'j3', ...at(0, 60) },
    { id: 'j4', ...at(-70, 150) },
    { id: 'j5', ...at(100, 125) },
    { id: 'j6', ...at(-70, -60) },
    { id: 'j7', ...at(-60, -285) }
  ];

  /*
   * Yol parçaları: [a, b, özellikler]
   *  stairs   : merdiven var mı
   *  slope    : ortalama eğim (%)  — %5 üstü tekerlekli sandalye için zorlayıcı, %8 üstü uygun değil
   *  surface  : 'good' | 'rough' | 'gravel'
   *  tactile  : görme engelli kılavuz yüzeyi (hissedilebilir zemin) var mı
   *  lit      : aydınlatma var mı
   *  name     : sesli/yazılı tarif için yol adı
   */
  const EDGES = [
    ['iett', 'j7', { slope: 3, surface: 'rough', tactile: false, lit: true, name: 'Şile yolu kaldırımı' }],
    ['j7', 'gate', { slope: 4, surface: 'good', tactile: true, lit: true, name: 'kapı önü rampalı yaya yolu' }],
    ['iett', 'gate', { stairs: true, slope: 0, surface: 'good', tactile: false, lit: false, name: 'durak kısa yolu merdivenleri' }],
    ['gate', 'shuttle', { slope: 1, surface: 'good', tactile: true, lit: true, name: 'servis peronu' }],
    ['gate', 'j1', { slope: 4, surface: 'good', tactile: true, lit: true, name: 'ana yaya aksı' }],
    ['shuttle', 'j1', { slope: 2, surface: 'good', tactile: false, lit: true, name: 'servis yolu kenarı' }],
    ['j1', 'rector', { stairs: true, slope: 0, surface: 'good', tactile: false, lit: true, name: 'rektörlük ön merdivenleri' }],
    ['j1', 'j6', { slope: 5, surface: 'good', tactile: true, lit: true, name: 'batı rampası' }],
    ['j6', 'rector', { slope: 2, surface: 'good', tactile: true, lit: true, name: 'idari bina yan girişi (rampalı)' }],
    ['j1', 'j2', { slope: 10, surface: 'good', tactile: true, lit: true, name: 'merkez yokuşu' }],
    ['j1', 'eng', { slope: 4, surface: 'good', tactile: false, lit: true, name: 'doğu yürüyüş yolu' }],
    ['eng', 'j2', { slope: 3, surface: 'good', tactile: false, lit: true, name: 'mühendislik arka geçidi' }],
    ['j6', 'j2', { slope: 2, surface: 'good', tactile: true, lit: true, name: 'meydan geçişi' }],
    ['j6', 'class', { slope: 3, surface: 'good', tactile: true, lit: true, name: 'derslik yolu' }],
    ['j2', 'lib', { slope: 2, surface: 'good', tactile: true, lit: true, name: 'kütüphane aksı' }],
    ['class', 'lib', { stairs: true, slope: 0, surface: 'good', tactile: false, lit: true, name: 'derslik–kütüphane merdivenli kısa yol' }],
    ['lib', 'j3', { slope: 2, surface: 'good', tactile: true, lit: true, name: 'kütüphane kuzey çıkışı' }],
    ['eng', 'cafeteria', { slope: 6, surface: 'rough', tactile: false, lit: true, name: 'yemekhane yokuşu' }],
    ['j3', 'cafeteria', { slope: 3, surface: 'good', tactile: true, lit: true, name: 'yemekhane yolu' }],
    ['j3', 'center', { slope: 2, surface: 'good', tactile: true, lit: true, name: 'öğrenci merkezi yolu' }],
    ['class', 'center', { slope: 7, surface: 'gravel', tactile: false, lit: false, name: 'çakıllı park içi patika' }],
    ['center', 'j4', { slope: 3, surface: 'good', tactile: true, lit: true, name: 'yurtlar yolu' }],
    ['j4', 'dormF', { slope: 4, surface: 'good', tactile: true, lit: true, name: 'kız yurdu girişi' }],
    ['j4', 'dormM', { slope: 4, surface: 'rough', tactile: false, lit: true, name: 'erkek yurdu yolu' }],
    ['dormF', 'dormM', { stairs: true, slope: 0, surface: 'good', tactile: false, lit: false, name: 'yurtlar arası merdiven' }],
    ['j3', 'j5', { slope: 3, surface: 'good', tactile: false, lit: true, name: 'kuzeydoğu yolu' }],
    ['cafeteria', 'j5', { slope: 5, surface: 'good', tactile: false, lit: true, name: 'yemekhane arkası' }],
    ['j5', 'health', { slope: 2, surface: 'good', tactile: true, lit: true, name: 'sağlık birimi girişi' }],
    ['j5', 'sports', { slope: 4, surface: 'rough', tactile: false, lit: false, name: 'spor alanı yolu' }],
    ['health', 'j4', { slope: 3, surface: 'good', tactile: false, lit: true, name: 'sağlık–yurtlar bağlantısı' }]
  ];

  const TYPES = {
    ramp: { label: 'Rampa eksikliği', icon: '♿', hint: 'Bina, kafe veya derslik girişinde rampa yok ya da çok dik.' },
    sidewalk: { label: 'Bozuk / eğimli kaldırım', icon: '🚧', hint: 'Kırık, çukurlu, yüksek bordürlü veya aşırı eğimli yol.' },
    tactile: { label: 'Kılavuz çizgi engeli', icon: '🦯', hint: 'Hissedilebilir yüzeyi kapatan scooter, tabela, araç vb.' },
    visual: { label: 'Görsel erişim eksiği', icon: '👁️', hint: 'Braille/sesli anons yok, yetersiz aydınlatma, okunmayan tabela.' },
    hearing: { label: 'İşitme erişimi eksiği', icon: '🧏', hint: 'Görsel anons ekranı, ışıklı alarm veya altyazı yok.' },
    other: { label: 'Diğer', icon: '❗', hint: 'Diğer erişilebilirlik sorunları.' }
  };

  const PROFILES = {
    wheelchair: { label: 'Tekerlekli sandalye', icon: '♿',
      hint: 'Rotalarda merdivenler ve %8 üstü eğimler tamamen dışlanır; rampa ve kaldırım bildirimleri öne çıkar.' },
    visual: { label: 'Görme engelli', icon: '🦯',
      hint: 'Kılavuz yüzeyli ve aydınlık yollar tercih edilir; tarifler sesli okunabilir, yüksek kontrast ve büyük yazı önerilir.' },
    hearing: { label: 'İşitme engelli', icon: '🧏',
      hint: 'Uyarılar ekran yanıp sönmesi ve titreşimle verilir; sesten metne ve canlı altyazı desteği açılır.' },
    standard: { label: 'Standart / Destekçi', icon: '🚶',
      hint: 'En kısa rotalar gösterilir. Engel bildirerek ve doğrulayarak kampüsü herkes için erişilebilir kıl.' }
  };

  const DAY = 86400000;
  const now = Date.now();
  const SEED_REPORTS = [
    { id: 'r1', type: 'ramp', title: 'Öğrenci merkezi kafe girişinde rampa yok', desc: 'Ön kapıda iki basamak var, yan kapı kilitli. Tekerlekli sandalyeyle girilemiyor.',
      ...at(-20, 95), status: 'open', severity: 3, author: 'Elif K.', createdAt: now - 6 * DAY, confirmations: 7 },
    { id: 'r2', type: 'sidewalk', title: 'Yurtlar yolunda kırık kaldırım taşları', desc: 'Yaklaşık 10 metrelik bölümde taşlar yerinden oynamış, tekerlek takılıyor.',
      ...at(-48, 128), status: 'open', severity: 2, author: 'Mert A.', createdAt: now - 3 * DAY, confirmations: 4 },
    { id: 'r3', type: 'tactile', title: 'Kılavuz çizgi üzerinde park edilmiş scooterlar', desc: 'Meydan geçişinde hissedilebilir yüzeyin üstüne scooter bırakılıyor.',
      ...at(-35, -60), status: 'open', severity: 3, author: 'Zeynep T.', createdAt: now - 1 * DAY, confirmations: 9 },
    { id: 'r4', type: 'hearing', title: 'Yemekhanede sıra numarası sadece sesli okunuyor', desc: 'Görsel numara ekranı yok, işitme engelli öğrenciler sırayı kaçırıyor.',
      ...at(108, 48), status: 'open', severity: 2, author: 'Can D.', createdAt: now - 9 * DAY, confirmations: 5 },
    { id: 'r5', type: 'visual', title: 'Servis durağında sesli anons ve Braille tabela yok', desc: 'Hangi servisin geldiği yalnızca araç camındaki küçük yazıdan anlaşılıyor.',
      ...at(60, -218), status: 'open', severity: 2, author: 'Ayşe Y.', createdAt: now - 12 * DAY, confirmations: 6 },
    { id: 'r6', type: 'ramp', title: 'Kütüphane girişine rampa yapıldı', desc: 'Geçen dönem bildirilen eksiklik giderildi, rampa ve tutamak eklendi.',
      ...at(15, 12), status: 'resolved', severity: 3, author: 'Pınar İ.', createdAt: now - 40 * DAY, resolvedAt: now - 10 * DAY, confirmations: 11 },
    { id: 'r7', type: 'sidewalk', title: 'Şile yolu durak önünde yüksek bordür', desc: 'Duraktan kaldırıma çıkış 20 cm, rampa yok.',
      ...at(-50, -302), status: 'open', severity: 2, author: 'Burak S.', createdAt: now - 15 * DAY, confirmations: 3 },
    { id: 'r8', type: 'visual', title: 'Erkek yurdu yolunda aydınlatma yetersiz', desc: 'Akşam saatlerinde yol neredeyse karanlık, az gören öğrenciler için riskli.',
      ...at(-68, 205), status: 'resolved', severity: 1, author: 'Deniz Ö.', createdAt: now - 30 * DAY, resolvedAt: now - 4 * DAY, confirmations: 3 }
  ];

  const SEED_LEADERBOARD = [
    { name: 'Zeynep T.', score: 214 },
    { name: 'Pınar İ.', score: 187 },
    { name: 'Elif K.', score: 142 },
    { name: 'Mert A.', score: 96 },
    { name: 'Ayşe Y.', score: 71 },
    { name: 'Can D.', score: 48 }
  ];

  const EMPATHY_INFO = {
    none: { title: 'Normal görünüm', text: 'Bir mod seçerek farklı algı biçimlerini deneyimleyebilirsin.' },
    blur: { title: 'Bulanık görme', text: 'Katarakt, yüksek miyopi veya diyabetik retinopati gibi durumlarda ayrıntılar seçilemez. Küçük yazılar, düşük kontrastlı tabelalar ve ikonlar okunmaz hale gelir. Büyük yazı ve yüksek kontrast bu yüzden önemlidir.' },
    protanopia: { title: 'Protanopi', text: 'Kırmızı koni hücreleri çalışmaz. Kırmızı ve yeşil birbirine karışır, kırmızı daha koyu görünür. Erkeklerin yaklaşık %1\'i etkilenir. Yalnızca renkle verilen “tehlike / güvenli” bilgisi kaybolur.' },
    deuteranopia: { title: 'Döteranopi', text: 'En yaygın renk körlüğü türüdür. Yeşil koniler çalışmaz; kırmızı, yeşil, kahverengi ve turuncu ayırt edilemez. Haritadaki “açık / çözüldü” renklerini karşılaştırmayı dene.' },
    tritanopia: { title: 'Tritanopi', text: 'Mavi koniler çalışmaz. Mavi ile yeşil, sarı ile pembe karışır. Nadir görülür ama bilgi tasarımında mavi-sarı kontrastına güvenmenin riskini gösterir.' },
    achromatopsia: { title: 'Akromatopsi', text: 'Hiç renk görülmez, dünya gri tonlardır. Genellikle ışığa hassasiyet ve düşük görme keskinliği de eşlik eder.' },
    tunnel: { title: 'Tünel görüşü', text: 'Glokom veya retinitis pigmentosa çevresel görüşü daraltır. Yalnızca merkezdeki küçük bir alan görülür; yandan gelen bisiklet, basamak ya da engel fark edilmez. İmleci ya da parmağını hareket ettirerek ekranı keşfet.' }
  };

  global.INV_DATA = { CENTER, PLACES, JUNCTIONS, EDGES, TYPES, PROFILES, SEED_REPORTS, SEED_LEADERBOARD, EMPATHY_INFO, at };
})(window);
