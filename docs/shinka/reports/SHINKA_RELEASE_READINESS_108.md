# Shinka yayın adayı · 108 tek teslim raporu

6 Aralık 2026, Türkiye. Git teslim dalı `Test`. Aday `Buildmarker-108` / `HC-107.0`. “Yayımlanan” aşağıda Base44’de erişilebilen QA örneğini ifade eder, son kullanıcılara açılış veya 108’in yayımlandığı anlamına gelmez.

**Repo durumu** `REPO_CLOSED_PENDING_BASE44_VERIFICATION`. İki tam yerel tarayıcı koşusu ve zorunlu repo kapıları geçti. Base44 yayın, sağlayıcı, saklanan veri ve fiziksel cihaz kabulü açık.

## Dal ve sürüm kanıtı

| Yüzey | Gözlem |
| --- | --- |
| İlk fetch | Yerel Test ve `origin/Test` aynıydı, `323f8d1efa4ca494962c8223ac8d0b1ce085bfd1`. `origin/main` `d343a9feefa217aa17f4c2579c6897c88a9563bb` idi. Test’e özgü veya yayımlanmamış commit yoktu. |
| Main → Test | Yalnız Test üzerinde 20 commit fast-forward. Taban ağaç birebir `d343a9f`, Buildmarker-107 / HC-106.0. Main ve iki geliştirici dalına yazılmadı. AGENTS.md değişmedi. |

## Yayımlanan QA örneği ve gerçek tarayıcı

| Yüzey | Gözlem |
| --- | --- |
| Kullanıcının Chrome oturumu | Doğru Shinka uygulaması ve alan adı doğrulandı. Builder Main kaynak görünümünde `Buildmarker-107`, `HC-106.0` ve `calendar-readback/104` görüldü. Açılan Onboarding/You shared dosyalarının seçili kaynak işaretleri 107 ile uyumlu. Bu, deploy edilen worker’ların tam hash eşitliği değil. |
| Yayımlanan frontend | Anonim gerçek tarayıcıda Intro → Welcome → Back. `data-shinka-build=Buildmarker-107`, Apple ve Google görünür, yaş ve Terms başlangıçta işaretsiz. Chrome asset’i `/assets/index-aiKXNYCH.js`, SHA-256 `7fb7bbb1240f352e76d286ac6056bd7e32b63f0ca26b784b6959d56b3eb75b77`. 108 yayımlanmadı. |
| Yayımlanan açık API | Kimlik bilgisi olmadan `publicSettings` HTTP 200, `applicationSession` HTTP 401 / `AUTH_REQUIRED`, `termsAcceptance.policy` HTTP 200 / `READY` / `terms-v1.0`, onaylı iki belge URL’si. Bu, canlı Terms yapılandırmasını doğrular. Korunan native worker’ların kaynak eşitliğini doğrulamaz. |
| CLI | `base44 whoami` oturum bulunmadığını bildirdi. Gerçek web incelemesi mevcut tarayıcı bağlantısıyla sürdü. |
| Açık ürün oturumu | Güncel koşulları isteyen gerçek Terms kapısı, erişimi engellemeden açılan salt okunur Hesap ve Gizlilik ekranı. Uygulama bu oturumda hesap silmeyi yönetici korumasıyla devre dışı, geri çekilebilir aktif sağlık onamını yok gösterdi. Bu bir UI projeksiyonu, geçmiş kayıtların envanteri değil. Builder App Users’ta korunan Sariverim hesabının `admin` rolü görüldü. |
| Sahibine ait kapılar | Mevcut Security raporu `Out of date`, 0 açık / 14 acknowledged gösterdi. Scan ve canlı Full Health çalıştırılmadı. Canlı kabul, profil, dönem, günlük, sağlık onamı ve rol kayıtlarına yazılmadı. |

İlk Apple/Google giriş denemesi otomatik incelemede gerçek sağlayıcı kimlik doğrulamasına ilişkin hesap yetkisi belirtilmediği için engellendi. Kullanıcı ayrı test hesaplarını açıkça yetkilendirdikten sonra kişisel Chrome oturumundan ayrı tarayıcıda Google yönlendirmesi doğrulandı. Google ilk izinli adresi bulamadı. İkinci hesap geçiş anahtarı doğrulamasına ulaştı ve bu adım kullanıcıya devredildi. Bu gözlem tek başına OAuth callback veya Terms kabulü kanıtı değil. Apple’ın gerçek callback’i için ayrı sağlayıcı oturumu gerekir. Yerel sağlayıcı dönüşü App’in gerçek akışını kullanır, fakat sağlayıcıyı çağırmaz.

## Yeniden üretilenler ve düzeltmeler

| Bulgu ve 107 yeniden üretimi | Kök neden ve adayda beklenti |
| --- | --- |
| **First Shinka**. Hazırlıkta atama çağrısını beklet, tarayıcı zaman aşımını geçir, ilk hydrate sonucu henüz atama yokken Retry’a bas ve eski yanıtı sonra bırak. OV12 eski kaynakta tek istek ve bağımsız son okuma şartını sağlamadı. | Tarayıcı sınırı SDK çağrısını iptal etmiyordu, fakat ekran çağrının hâlâ beklediğini bilmiyordu. Eski istek tamamlanana kadar Retry yalnız okur. Tamamlanınca kapsam ve cooldown korumasıyla son bir hydrate yapılır, başka yazma gönderilmez. İlk hydrate geç dönerse yeni sonuç gözlemi kaybolmaz. OV13 geç gelen 429 ve 503’te sunucunun daha uzun Retry-After değerine uyar, pasif yazma yapmaz. Backend aynı günlük atamayı bağımsız doğrular. |
| **Health makbuzu**. Yerel gerçek handler özel dosyayı ve rapor satırını sakladıktan sonra istemciye run ID’siz 200 döndür. 107’de beklenen UNKNOWN görünmedi. | Çözülmüş SDK yanıtı kaydın kanıtı sayılıyordu. Artık save ve saveStatus tam olarak gönderilen run ID’yi doğrular. Durum sorgusu yazmaz. Yeniden yükleme saklanan satırı listeler, özel URL yalnız açık kullanıcı eylemiyle alınır. SDK’nın doğrudan hata gövdesindeki imzalı yükleme makbuzu aynı raporun açık Retry’ında yeniden kullanılır. |
| **Geniş WebKit Profil koşusu**. 107’nin kanonik 881 testi geçti ancak tam koşu Profil son içerik/alt çubuk çakışması iddiasıyla durdu. 320 px TR %200 metinde yer ayırıcı ilk ölçümde 67 px, çubuk 121 px idi. Observer sonrası yer 121 px oldu ve kaydırma sonu 2.930’dan 2.984 px’e kaydı. | Test yeni alt sınıra kaydırmadan eski maksimumu ölçüyordu. Test, gerçek dock ile rezerv alanın eşleşmesini ve yeni kaydırma sonuna ulaşılmasını bekliyor. Aynı çakışma assertion’ı, görünür kontrol, klavye ve geometri sınırları duruyor. Ürün CSS’i veya 083 safe-area davranışı değiştirilmedi. |
| **Profil → Ana Sayfa**. Tam ara WebKit koşusu, doğrulanmış profil adı ve dil kaydından sonra Ana Sayfa eski günlük yanıtı tutarken eski adı yakaladı. | Başlık, bekleyen `today` çağrısı bitene kadar günlük yanıtındaki eski profil adını tercih ediyordu. Daha yeni doğrulanmış profil adı, ondan önce başlamış günlük okumanın adını geçersiz kılar. Sonraki doğrulanmış günlük okuma ise adı veya NULL sonucunu tekrar güncelleyebilir. Tercih kaydı profil adına yeni doğrulama damgası vermez. İlk geniş düzeltme YU06’daki taze NULL adını gölgeledi ve elendi. DU10, değişmemiş YU06 ve bekletilen `checkYouFlow` iki sırayı, değişmeyen atamayı ve yetki kaybında adın gizlenmesini doğrular. |
| **Bağımlılık kapısı**. Kilitli 107 npm audit, `@base44/sdk` → `socket.io-client` → `engine.io-client` → `ws@8.21.0` zincirinde 4 yüksek bildirim üretti. | Dördü tek geçişli `ws` danışmanlık kaydından türeyen kapı sonuçları. Yalnız `engine.io-client` altında güvenli 8.x çözümleme, kilitte `ws@8.23.1`. SDK değişmedi, 7 günlük kural korundu. Upstream bu gereksinimi taşıdığında override kaldırılabilir. [GitHub danışmanlık kaydı](https://github.com/advisories/GHSA-37g9-w4hg-h9qr). |

Calendar’ın 105’te kaldırılan teknik düğmeleri geri gelmedi. 320 px onam etiketi dokunma, Space ve odak korunması ayrıca sınanıyor, onay kutusuna dokunmak yazma sayılmıyor. Calendar yazma, izin, saklanan kayıt ve okuma modelleri değişmedi. 107’de macOS odaklı Calendar 8 akış / 2 süreklilik / 40 düzeltme / 20 belirsiz sonuç / 20 geri bildirim geçti. Orijinal odaklı Health yaklaşık 4,26 sn’de 149 PASS / 13 BLOCKED verdi, H08-004 geçti. Bunlar tek başına 107’nin geniş FAIL’ini veya eski Windows WebKit bulgularını kapatmaz.

## Yerel doğrulama

macOS 27.2.1 arm64, Node 26.0.0, Playwright 1.64.0. Gerçek App ekranları yerel tarayıcıda çalıştı. Kimlik ve ürün verisi izole sentetik taşımadan, seçili senaryolarda gerçek native handler ve fiziksel SDK loopback’inden geldi. Yayımlanan Base44 verisiyle eşdeğer veya fiziksel cihaz kanıtı sayılmadı.

- Son kaynakla `FOUNDATION_BROWSER=chromium npm run test:foundation` ve `FOUNDATION_BROWSER=webkit npm run test:foundation` çıkış kodu 0. Chromium 156.0.8078.4 ve WebKit 27.2 ayrı ayrı **884/884** kanonik test ve sıfır sayfa hatası verdi. Core’dan sonraki tüm App, mobil ve Health kapıları da tamamlandı. Geçmiş Windows WebKit başarısızlıkları tarihçede durur, bu macOS sonucu Windows kabulü değildir.
- App kapsamı her koşuda 36 auth-first ve 86 Terms matrisi, 12 yönetici provası, 6 onboarding kapanışı, 8 dar ekran onboarding düzeltmesi, 80 Home ve 112 Profil konum kombinasyonu, 25 Profil akışı, 89 tema, 42 Pattern, 38 gizlilik, 19 yönetici navigasyonu ve 90 Calendar senaryosu içerir. Calendar’ın 90’ı 8 akış, 2 süreklilik, 40 düzeltme, 20 belirsiz-sonuç ve 20 geri-bildirim check’idir. Gerçek sağlayıcı izinleri ve donanım katmanları bu sayılara dahil değil.
- HC-107.0 katalogda 188 kimlik kalır. Eklenen veya silinen Health kimliği yok. H03-007, H07-013, H13-015 ve H13-018 güncellendi. 162 uygulama içi kontrol her iki motorda 149 PASS ve yerel olmayan önkoşullar için beklenen 13 BLOCKED, sıfır FAIL verdi. H08-004 geçti. Kalan 12 yerel regresyon ve 14 dış kabul maddesi uygulama içi PASS sayılmıyor. Özel rapor senaryosu iki koşu için toplam iki özel dosya yüklemesini ve iki geçmiş satırını, aynı rapor Retry’ında yeni dosya yüklenmemesini, iki salt okunur durum sorgusunu, yeniden açılışta yalnız geçmiş okumasını ve tek açık eylemle tek imzalı URL okunmasını doğruladı.
- Repo Health 19/19, kilitli kurulum, npm ağaç sonu, `npm audit --json`, `security:deps` (0 açık), TypeScript, ESLint, üretim build, `git diff --check` ve üretilmiş beş paket tarihçesi geçti. .npmrc’nin mevcut `min-release-age-exclude` uyarısı değişmedi. App Store için önceden duran ZIP ve dizindeki toplam 29 dosya yerinde ve aynı içeriğe sahip. Yalnız bu checkout’un `.git/info/exclude` listesinde işaretlendiler, teslim commit’ine girmediler.

## Eş koşullu performans ve çağrı yükü

`measureTransitions.mjs` gerçek SDK ve üretim derlemelerini yerel sentetik HTTP ile karşılaştırdı. Chromium, 390×844, 4× CPU yavaşlatma, her işlev için sabit 200 ms, her asset için 40 ms, iki tarafta da dış font kapalı. Sürüm başına ekran ve ziyaret türü başına 5 ölçüm, toplam 50 açılış/yükleme ve 180 uygulama içi geçiş. İlk açılış ve reload içerik hazır olduğunda ölçüldü. Sekmeye dönüş sütunu varsa taze isteğin bitişini de bekler. Ölçümler canlı gecikme, cihaz ölçümü veya saha INP’si değildir.

| Ekran | İlk içerik 107 → 108, ms | Reload 107 → 108, ms | Aynı uygulamada dönüş 107 → 108, ms | İlk açılıştaki işlevler, iki sürüm |
| --- | ---: | ---: | ---: | --- |
| Anonim Intro | 410 → 416 | 342 → 341 | — | Açık ayarlar ve oturum (2) |
| Ana Sayfa | 712 → 711 | 708 → 709 | 248 → 248 | Ayarlar, oturum, hydrate ve `dailyMessage.today` (4) |
| Calendar | 800 → 795 | 760 → 761 | 82 → 81 | Ayarlar, oturum, hydrate ve `calendar.read` (4) |
| Pattern | 776 → 769 | 764 → 764 | 264 → 264 | Ayarlar, oturum, hydrate, `pattern.themes` ve `pattern.lunar` (5) |
| Profil | 764 → 763 | 761 → 761 | 281 → 282 | Ayarlar, oturum, hydrate ve `you.read` (4) |

Her iki sürümde Calendar tekrar ziyaretlerinde 35/40 sıfır işlev çağrısı, 5/40 bir taze okuma. Pattern’de 15/40 sıfır, 25/40 iki bağımsız bölüm çağrısı. Ana Sayfa’da 15/45 sıfır, 30/45 bir `today`. Profil’in 40 tekrarının her biri bir taze `you.read` yaptı. Hızlı örtüşen Profil aç/kapat testi aynı bekleyen okumayı paylaşır, tamamlanmış sonucu önbellekten yeni profil diye göstermez. Dondurup etkinleştirme, sürüm başına 25 gözlemde ilk görünür içeriğe medyan 21 ms verdi. İlk görünür olmak, arka plandaki verinin taze doğrulandığı anlamına gelmez. Isınmış DOM belgesi/dinleyici büyümesi kapısı iki sürümde de geçti.

Tarayıcı işlev çağrısı fiziksel SDK okumalarına eşit değil. Kurulu SDK 0.8.64 ile gerçek native Calendar handler’ı ve izole sağlayıcıda 107 ve 108 aynı sayımları verdi. İlk ay **18 okuma / 0 yazma**, ilk onam+dönem **129 / 5**, bekleyen orijinal işlem durumu **21 / 0**, açıkça yetkili aynı makbuzla backend devamı **110 / 3**. Sonuncusu 105’ten beri kullanıcı arayüzünde bir Continue düğmesi değildir. Yanıtı kayıp onam olayı devamı **86 / 2**. Test yetkisi ve yapay hata trafiği normal kullanım/tenant kotası değildir. Ölçümler 108 için genel bir hız kazanımı göstermiyor, mevcut güvenlik ve okuma sınırları değişmedi.

`measureMaintenance.mjs` bütçesi de geçti. Üretim başlangıç JS’i ham **463.869 B** (sınır 500.000), gzip **156.040 B** (sınır 165.000). CSS ham 61.405 B (sınır 90.000), gzip 13.194 B (sınır 16.000). Dokuz rotada 27 örnek hatasız, döngüsel modül bağımlılığı yok, sentetik asset hatasında gerçek App’in tam reload ile toparlanması geçti. Sahadan p75 veya INP ölçülmedi.

## Kapsam ve yayın sırası

1. `Test` commit ve kontrol sonuçlarını incele. Main merge sahibine ait. Uygulamanın erişilebilen sürümü 107, Test teslimi 108.
2. Base44’de mevcut kapalı entity envanterini doğrula ve aynı commit’in native function/shared grafiğini eşle. 108’in şema farkı yok. `HC-107.0` ve 108 içerik politikası metadatası frontend ile eşleşmeli. Koşul yapılandırmasını ve 075 onaylı `terms-v1.0` sözleşmesini doğrula. Farklı aktif sürümü kanıtı olmadan değiştirme. Geçmiş onam, receipt, içerik ve sağlık verilerini temizleme veya yeniden üretme.
3. Eşleşen frontend’i Base44’den sahibi yayımlar. Yayımlanan build ve worker kaynaklarını doğrula. Ayrı test hesabında gerçek Apple ve Google dönüşü, yeni/yarım/tamamlanmış hesap ve Terms, ilk sağlık onamı/dönem, günlük, Calendar ve tercih yazmalarının yeniden okunuşu, rol ve ayrı gizlilik senaryoları. Silme ve geri çekme yalnız o hesaba ait kontrollü kabulde.
4. Sahibi canlı Full Health ve Security Scan çalıştırır. Sonra fiziksel iOS ve Android’de native giriş dönüşü, klavye, geri hareketi, wrapper safe-area, arka plan/reconnect ve gezinme kabulü. WebKit ve Chromium emülasyonları cihaz kanıtı değildir.
