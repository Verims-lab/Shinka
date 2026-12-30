# Shinka 153 — Bağımlılıklar, ilk yolculuk ve First Shinka

**30 Aralık 2026 · Test · Buildmarker-153 / HC-147.0 · Canlı Full Health NOT_RUN**

[152 tesliminden](SHINKA_HEALTH_ALIGNMENT_152.md) kalan üç bulgu incelendi. Bağımlılık kapısı sıfır bulguyla geçti. Kalıcı içerik hataları geçici kartı açmıyor. Birleşik yolculukta **241 → 196 kota okuması** ve **322 → 267 fiziksel SDK çağrısı** ölçüldü. **90 hedefi karşılanmadı.** Gerçek Base44 kotası ve cihaz performansı bu ölçümün dışında.

## Kaynak ve kapsam

`Verims-lab/Shinka` içinde yerel ve uzak Test, `b2840cc2f2f7a6476e7687acd9150fd93e088041` ile aynıydı. Başlangıç Buildmarker-152 / HC-146.0. Fetch sonrasında iki yeni commit, Test’e fast-forward ile alındı. `a2a2c5c` frontend SDK’yı 0.8.74’ten 0.8.75’e yükseltiyor. PR 137 birleşimi `31341a6c00ff37082c227c0f97b56224d4f1e7e3` karşılaştırma tabanı oldu. [Git aralığı](https://github.com/Verims-lab/Shinka/compare/b2840cc...31341a6).

Başlangıç ağacı temizdi. Yayımlanmamış commit yoktu. `AGENTS.md`, geçmiş raporlar, 152 eşleme çalışması ve diğer geliştiricilerin geçmişi korundu. Bağımlılık kurulumu ve testler ayrı bir temiz kopyada yürütüldü. Ürün şeması, içerik, canlı veri ve uzak main, GizemTest, AydanTest değişmedi.

## 1. Kilitli bağımlılıklar

Başlangıçta `npm run security:deps` başarısızdı. `npm audit --json` üç paket altında dört advisory döndürdü. Resmî GitHub kayıtlarının etkilenen aralıkları, npm yayın tarihleri ve `npm ls --all` ile `npm explain` zincirleri birlikte kontrol edildi.

| Paket | Eski → yeni | Bağ ve etki |
|---|---|---|
| Vite | 8.2.4 → 8.2.6 | Doğrudan geliştirme bağımlılığı. [Kritik advisory](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) ağa açılmış dev sunucusunu etkiliyor. Repo varsayılanında `--host` veya `server.host` yok. Build aynı aracı kullanıyor. Üretilen statik istemci geliştirme sunucusunu çalıştırmıyor. 8.2 dalında düzeltme sınırı 8.2.5, kayıt defterindeki ilk uygun yayın 8.2.6. |
| Axios | 1.20.0 → 1.22.0 | Uygulama sırasında `@base44/sdk@0.8.75 → axios ^1.20.0`. [Yüksek bulgu](https://github.com/advisories/GHSA-6746-99mh-37fc) fetch sinyal temizliğinde önceden bozulmuş prototiple ilgili. 1.21.0 düzeltmesi tek başına yetmiyor. [Orta bulgu](https://github.com/advisories/GHSA-26pv-57r2-4g6r) yalnız eğik çizgilerden oluşan temel URL ve denetlenmeyen yol koşullarında yönlendirmeyi etkiliyor. Her ikisini ilk kapsayan sürüm 1.22.0. Uygulamada bu koşulların gerçekleştiği iddia edilmiyor. |
| semver | 6.3.1 → 6.3.2 | [Orta seviye aralık ayrıştırma maliyeti](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) geliştirme ve CI lint zincirinde. `eslint-plugin-react@7.37.5` doğrudan ve `resolve@2.0.0-next.6 → node-exports-info@1.6.0` üzerinden aynı `^6.3.1` aralığını kullanıyor. |

`package.json` yalnızca doğrudan Vite sürümünü ve kullanılan paket yöneticisi kaydını değiştiriyor. Axios ve semver geçişli kaldı. Vite’ın `~1.2.18` gereksinimi Rolldown 1.2.13 → 1.2.19 ile onun tam eşleşme istediği `@oxc-project/types` 0.156.0 sürümünü ve platform paketlerini getirdi. İsteğe bağlı wasm32 bağlayıcısı `@emnapi/*`, `@napi-rs/wasm-runtime` ve `@tybys/wasm-util` girdilerini gerektiriyor. Bunlar macOS’ta kurulu ağaçta bulunmuyor. Axios’un eski `proxy-from-env` bağı kalktı. Yeni override, zorlamalı audit düzeltmesi veya advisory istisnası yok. `@base44/vite-plugin@1.0.57` ve `vite.config.js` korundu. Backend girişlerinin 0.8.54/0.8.57 SDK bağımlılıkları ayrıca sınandı. Üç yerel SDK sürümü de `^1.20.0` aralığından Axios 1.22.0 çözdü. Hosted Deno’nun gerçek geçişli sürümleri yerel kilitle kanıtlanamaz.

### Bekleme kuralı

Makinenin npm 11.12.1 sürümü `min-release-age-exclude` için bilinmeyen seçenek uyarısı verdi. Global kurulum değiştirilmeden npm 11.21.3 kullanıldı. [.npmrc](../../../.npmrc) yedi günü ve yalnız `@base44/*` için [npm’in kapsam istisnasını](https://docs.npmjs.com/cli/v11/using-npm/config/#min-release-age-exclude) açık liste biçiminde tanımlıyor. [Yerel registry testi](../../../scripts/verifyReleaseAge.mjs) altı günlük kapsam paketini, sekiz günlük dış alt bağımlılığı ve sekiz günlük bağımsız paketi gerçekten çözdü. Kapsam istisnası alt bağımlılığa geçmedi. 26 yeni veya değişen kilit girdisinin tamamı yedi günden eski. En yenisi 2 Aralık tarihli Axios. 30 Aralık tarihli SDK 0.8.75 main’den geldi ve izin verilen kapsama ait.

Boş dizinde `npm ci`, `npm ls --depth=0` ve `npm ls --all` geçti. Kilit baytları değişmedi. `npm audit --json` ve değiştirilmemiş `npm audit --audit-level=high --include=dev` tüm seviyelerde **0** bulgu verdi. macOS’ta npm, `fsevents@2.3.3` kurulum betiğinin `allowScripts` kaydı için uyardı. Yeni betik izni eklenmedi.

## 2. Aynı 60 saniyede birleşik yolculuk

[Ölçüm kodu](../../../scripts/measureOnboardingJourney.mjs) yeni kullanıcı, Welcome, sağlık verisi girmeden Cycle, ilk günlük atama, Calendar açılışı ve ilk onamlı eklemeyi gerçek backend işlevleriyle bellek içinde yürütüyor. [Ham ölçüm tablosu](SHINKA_JOURNEY_153.json) her aşamada entity, metot, çağıran fonksiyonlar, amaç, çağrı ve JSON baytlarını içeriyor. İstek değerleri ve kimlikler kaydedilmiyor. 159 önceki ve 142 güncel çağrı grubunun her aşamadaki metot, toplam çağrı ve baytları toplu sonuçlarla doğrulandı.

| Aşama | Kota | get | auth.me | Yazma | Fiziksel toplam | SDK giriş + çıkış B | Ortanca ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| Onboarding | 86 → 64 | 11 → 9 | 16 → 14 | 5 → 5 | 118 → 92 | 20.950 → 16.749 | 19,205 → 18,985 |
| İlk Shinka | 42 → 26 | 8 → 5 | 7 → 4 | 1 → 1 | 58 → 36 | 83.330 → 77.982 | 4,749 → 4,824 |
| Calendar | 113 → 106 | 14 → 14 | 14 → 14 | 5 → 5 | 146 → 139 | 30.613 → 28.680 | 5,800 → 6,175 |
| Toplam | 241 → 196 | 33 → 28 | 37 → 32 | 11 → 11 | 322 → 267 | 134.893 → 123.411 | 29,673 → 30,022 |

Kota `list + filter + count`. Liste sıfır, `filter` 240 → 195, `count` 1 → 1. `filter → get` dönüşümü **0**. 45 kota okuması (%18,7) ile birlikte beş `get` ve beş `auth.me` ortadan kalktı. 55 fiziksel çağrı (%17,1) azaldı. On iki işlev çağrısı iki tarafta eşit ve SDK toplamına ayrıca eklenmedi. SDK argüman dizileri 38.286 → 30.384 B, dönen JSON 96.607 → 93.027 B. İşlevlerin uygulamaya gönderdiği gövdeler 4.397 → 4.397 B. HTTP başlıkları, sıkıştırma ve sağlayıcı trafiği ölçülmedi.

Her iki kaynak için Node 26.0.0, aynı Vite ve SDK kurulumu, Europe/Istanbul, sabit iş saati ve aynı içerik seçimi kullanıldı. İlk kaynak kendi betiğiyle de 241 sonucunu verdi. Karşılaştırmada `ONBOARDING_METRICS_FIXTURE=1 node scripts/measureOnboardingJourney.mjs --with-calendar` kullanıldı. Önceki kaynak için `ONBOARDING_JOURNEY_SOURCE` ayrı 31341a6 kopyasına ayarlandı. Bayt ve çağıran bilgisi için `--trace-costs` eklendi. Bir ısınma sonrasında 21 çift ayrı Node sürecinde sıra dönüşümlü çalıştırıldı. Ortancalar `performance.now()` ile işlev çağrısı, yanıt ayrıştırma ve ertelenmiş işler üzerinden alındı. Toplam süre her koşunun toplamından hesaplandı. Çağrı izi ve JSON hesabı ayrı koşularda yapıldı. Son yerel koşuda ortanca süre 0,349 ms arttı. Zaman dağılımları örtüşüyor ve tutarlı süre kazancı görülmedi. Bu ölçümden hosted hızlanma oranı çıkarılamaz.

### Azalan işlemler ve korunan kontroller

| Davranış | Kaynak ve değişiklik | Belge, Health ve çalıştırılabilir kanıt |
|---|---|---|
| Onboarding | `journeyAdmission.js`, `userLifecycle.js` ve `onboardingOperations.js` lifecycle ve gizlilik sonucunu aynı isteğin girişinde bir kez değerlendiriyor. `base44OnboardingAdapter.js` yerel planı girişteki profil ve tercihlerden kuruyor. GeoNames ve eski reset kendi kontrollerini sürdürüyor. Hedef ile aktiflik yazma öncesinde, kayıt yazma sonrasında yeniden okunuyor. Initialize ancak yeni doğrulamayla snapshot döndürüyor. | [Mimari](../SHINKA_TECHNICAL_ARCHITECTURE.md), H07-006, H12-025, H04-007. NA37, AR11–AR15, D22 ve Cycle SDK senaryoları. |
| İlk Shinka | `dailyMessageOperation.js` ve `nativeDailyPersistence.js` aynı aşamada tekrarlanan yetki kontrollerini birleştiriyor. Günlük aday tekrar kontrol ediliyor. Oluşturmadan önce ve sonra güncel kullanıcı, Terms, lifecycle, gizlilik, aktif profil ve sağlık kullanıldıysa onam ile olay denetleniyor. Kalıcı kazanan kayıt bağımsız okunuyor ve sonuç dönmeden önce tekrar yetki aranıyor. | [Güvenlik](../SHINKA_SECURITY_PRIVACY.md), H09-006, H12-026. AR13–AR15, DM30–DM34, NA138/139. |
| Calendar | `nativeCalendarClient.js` yazmanın iki yanında ayrı kimlik doğruluyor. Gizlilik kontrolü Terms sonrasında. `base44CalendarReader.js` girişten hemen sonraki ilk gözlemde tekrarı kaldırıyor. `nativeCalendarGrant.js` yalnızca gerekli profil ve silme alanlarını seçiyor. Makbuz, rakip işlem, onam olayı, iki veri gözlemi, sürüm ve son yanıt yetkisi korunuyor. | [Akış](../SHINKA_BUSINESS_FLOW.md), H08-004/007. CW01/CW03, CM19/20, CG01–CG03, CG06, CG09–CG13. |
| Kalıcı hata | `FirstShinka.jsx`, `dailyMessageService.js`, `firstFallbackSession.js`, `Onboarding.jsx` ve `Home.jsx` kalıcı hatayı geçici içerikten ayırıyor. `healthReadDiagnostics.js` izinli kodu ve aşamayı koruyor. | [İçerik](../SHINKA_CONTENT_MODEL.md), [UX](../SHINKA_UI_UX_STANDARDS.md), H07-013 ve H12-026. DM22/34, DU12–DU16, OV13/15, `checkDailyFlow.mjs`. |

Welcome ve oturum 22 kota okumasında kaldı. İlk hydrate 7 → 5, initialize 26 → 17, profil 23 → 14, boş Cycle 8 → 6. Calendar açılışı 14 → 13, ilk kayıt 99 → 93. `UserPrivacyRequest.filter` 57 → 35, `AdminTestOperation.filter` 51 → 32, `UserTermsAcceptance.filter` 33 → 31, `UserPreferences.filter` 8 → 6. Yazmalar Welcome niyeti oluşturma ve bağlama, Terms kabulü, tercih, profil, günlük atama, Calendar makbuzu, onam, onam olayı, dönem ve makbuz tamamlama olarak kaldı.

Yalnızca aktiflik gereken okumalarda profil alanları sınırlandı. `calendarService.js` sonuçtaki revizyonu, kayıt ve tahmin günlerini doğruluyor. `CalendarMonth.jsx` bunları kullanıyor. İlk yazma yanıtı komşu ayları zaten üretmiyor. Durum kontrolü için var olan dar yanıtlar korundu. Günlük seçimde tüm metinleri taşımadan kütüphane ve eşleme doğrulaması yapılıyor. Bağımsız taşıma doğrulaması veya çoklu kayıt tespiti gerektiren doğal anahtar okumaları bir ID sorgusuyla değiştirilmedi.

### Hedefin üzerinde kalan 106 okuma

196 okumanın 103’ü aktör (5), lifecycle (32), Terms (31) ve gizlilik (35) filtreleri. Diğer 93’ü akış, içerik ve kalıcı kayıt kanıtları. Calendar’ın ilk kaydı tek başına 93 kota okuması gerektiriyor. Beş ayrı yazma, her iki taraftaki doğrulamalar, giriş ve son yanıt toplam 12 yetki sınırı oluşturuyor. Bu senaryoda 36 Terms, lifecycle ve gizlilik filtresi, 12 doğrudan User okuması ve 12 `auth.me` var. Geri kalan 57 kota okuması üç ek gizlilik kontrolü ile profil, silme, onam, olay, dönem, tahmin, makbuz ve rakip işlem sorgularını içeriyor. Bu sayı bir alt sınır iddiası taşımıyor.

Bir sonraki ölçülebilir seçenek, sağlayıcı desteği kanıtlanırsa sahibi ve sürümü atomik doğrulayan çok tablolu okumayı tek sunucu işleminde sınamak. Önce şema değiştirmeyen bir platform deneyiyle eşzamanlı geri çekme, hesap değişimi, eski sürüm, hatalı son okuma ve tekrar gönderim altında aynı güvenlik ve tekrar önleme kontrolleri yeniden doğrulanmalı. Örneğin 12 Calendar sınırında üç ayrı sorgu bir çağrıda birleşse bu kısımda en fazla 24 çağrı azalır ve toplam 172 olur. 90 için girişler ve kayıt kanıtları da birlikte tasarlanmalı. Bu hesap bir öngörüdür. 142/143’te ertelenen User durumu yetki kaynağı yapılmadı. Üretim geçişi, istekler arası izin önbelleği, pencere kaydırma veya yeni bekleme yok.

## 3. First Shinka ve 140 kararı

Eskiden `onFallback` gizlilik reddi dışında kalan her hatayı kabul ediyordu. Ayrıca genel bir 503 sınıfı kalıcı içerik kodunu örtebiliyordu. Yeni yol yalnız tanınan geçici veya belirsiz sonuçlara açık.

- **Geçici erişim.** Örneğin yazma öncesi kanıtlı 429. Aynı sekme ve sahibi için ilk deneme gönderilmeden ayrılır. En az beş dakika ve daha uzun Retry-After sonuna kadar kart korunur. `existing` yalnız okur.
- **Belirsiz sonuç.** Zaman aşımı, kayıp yanıt veya yazma sonrasındaki doğrulama kaybı ikinci otomatik atamayı açmaz. Geç yanıtın bekleme süresi korunur. Geçici kart günlük ID, Pattern girdisi veya onboarding tamamlama kanıtı sağlamaz.
- **Kalıcı hata.** `CONTENT_MAPPING_CONFLICT`, `INVALID_DOMAIN_RECORD`, eksik veya geçersiz içerik referansı, bozuk yanıt ve kalıcı 503 kodları geçici kartı başlatamaz. Geç yanıt veya sonraki okuma bu tür bir hata bildirirse kart durur. Yalnızca güvenli kod ve aşama tanıda kalır. Ham exception, kişi, içerik veya kayıt değeri eklenmedi. Sekme saklama alanına yalnız durdurma biti eklendi. Aynı sekmede hazırlık adımını yenilemek günlük çağrısı üretmiyor.
- **Erişim reddi.** 401/403, hesap, yetki, Terms ve onam reddi geçici içerik izni vermez. Doğrulanmış aktif kullanıcı tekrar geldiğinde Home ve gezinme korunur. Önceki hata işareti yalnızca `existing` okumasına izin verir. Gerçek kayıt doğrulanınca işaret kalkar.

Mevcut TR/EN `dailyCopy('empty')` durumu kullanıldı. Yeni metin ve teknik Retry, Check, Continue kontrolü eklenmedi. Kalıcı hata için farklı bir kullanıcı açıklaması ya da yeni kurtarma eylemi ayrıca ürün kararı gerektirir.

## 4. Health ve doğrulama

[Release Health](../SHINKA_RELEASE_HEALTH_CHECK.md) ve [geliştirme kuralları](../SHINKA_DEVELOPMENT_RULES.md) yeni sürümle eşleşiyor. Beklentiler değiştiği için Buildmarker-153 / HC-147.0 bir kez kaydedildi. [Üretilen son beş kayıt](../SHINKA_BUILD_HISTORY.md) 149–153. Katalogda yeni veya emekli case yok. Aynı ürün gereksinimlerini beş mevcut case’e bağladık.

| Case | Değişen beklenti ve kanıt |
|---|---|
| H07-013 | DU15 ve DU16 kalıcı hata, yeniden bağlanma ve sonradan başarısız olan salt okuma için kartın durduğunu doğruluyor. Gerçek uygulamada [yerel senaryo](../../../scripts/checkDailyFlow.mjs) sırasıyla tek `today`, yenilemede sıfır günlük çağrısı, aktif kullanıcı doğrulandığında yalnız `existing` bekliyor. |
| H12-026 | DM22 tam motor kodunu ve aşamasını doğruluyor. Yeni DM34, 503 içinde kalıcı hatayı, eşleme, şema, 401/403, geç yanıt ve güvenli tanıyı ayırıyor. Kalıcı tanı Health’te FAIL kalıyor. |
| H08-004 | CW01/CW03 güncel sahip ve yazma sırasını denetliyor. CG01 ve CG06 ilk onamlı ekleme için en çok 93 kota okuması, 12 doğrudan User, 12 auth ve beş yazma arıyor. |
| H08-007 | CM19 normal onamlı ayda 28 SDK okuması, iki gözlem ve son yetki kontrolünü bekliyor. Bu senaryo ilk onamsız açılıştan ayrı. |
| H12-025 | `localRegressionRequirements` ayrı Node testleri AR13–AR15’i de içeriyor. Aynı istekte değişen hesap, onam, olay, Terms ve gizlilik altında yazma ve sonuç paylaşımı sınanıyor. |

H04-007’de D22 yeni yazma yollarını da inceliyor. İncelenmemiş çağrı ve yöntemleri reddeden olumsuz örnekler eklendi. 17 suite, 193 tekil kayıt, 162 uygulama içi, 16 yalnız yerel, 15 harici ve sıfır gelecek kayıt doğrulandı. H12-026 için ayrı Node kapsamını gösteren bağlantı eklendi. Yerel gereklilikler 31’den 32’ye, Foundation 955’ten 958’e çıktı. Yerel gerekliliklerin 16’sı uygulama içi case’leri tamamlıyor. Bunlar plana ikinci kez eklenmedi. 419 atıf kimliği ve 51 betik yolu kontrol edildi. İki tarayıcının ID, ilişki ve durum listeleri eşit. 755 yardımcı doğrulama bağlantısı 652 ayrı ID’ye gidiyor. Veri modeli tablolarında 20 şema ve 125 alan yeniden karşılaştırıldı.

| Yerel kontrol | Gerçek sonuç |
|---|---|
| Foundation, filtresiz Chromium 156.0.8078.4 | 958/958 PASS, 0 FAIL, 0 sayfa hatası |
| Foundation, filtresiz WebKit 27.2 | 958/958 PASS, 0 FAIL, 0 sayfa hatası |
| Her tarayıcıdaki yerel Health benzetimi | 149 PASS (29 derleme zamanı, 10 DOM, 110 sentetik veya üstveri), 13 BLOCKED, 0 FAIL. Yerel kayıt SAVED, liste, yeniden açma ve aynı raporu kurtarma kontrol edildi. |
| Ek tarayıcı senaryoları | Her motorda 150 mobil düzen ve 5 üretim yönlendirmesi. Ölçüm izni ve sekme ayrımı iki motorda geçti. |
| `verifyAdmissionReuse` ve `verifyCalendarGrantRegressions` | 15/15 ve 194/194 PASS. İkinci grupta 112 Calendar, 11 geri okuma, 34 günlük ve 37 onboarding testi var. Bunlar Foundation toplamına eklenmedi. |
| Node ve SDK | Ölçüm 18/18, ertelenmiş User deneyi 10/10, oturum 9/9, GeoNames 12/12 PASS. GeoNames yerel SDK 0.8.75, 0.8.54 ve 0.8.57 ile ağsız. Native girişler, SDK02–04, DH01–03, CG06, RC29/33 geçti. Calendar için 0.8.75 ve 0.8.54 geri döngüde doğrulandı. |
| Bağımsız Cycle Bitir | 0.8.54 backend ve 0.8.75 istemciyle 11 senaryo geçti. Ayarlı ilk kayıtta 64 kota + 10 get + 10 auth = 84 okuma, dört yazma. Eski bağımsız 86 ile aynı ölçüm türü. Birleşik senaryonun başlangıç 86’sı yalnız onboarding kota okumalarıdır. |
| Diğer yerel ölçümler | Sağlık verili ayrı yolculukta 165 kota, 23 get, 27 auth ve 10 yazma. `measureCoreData` ve `measureTestDeletion` sentetik veride geçti. |
| Kalite ve bağımlılıklar | Temiz kilitli kurulum, iki bağımlılık ağacı, bekleme kuralı, audit, security:deps, health:repo, lint, typecheck, build ve `recordBuild --check` geçti. |
| Üretim paket bütçesi | İlk JS 485.770 / 163.712 B (ham / gzip), sınırlar 500.000 / 165.000 B. CSS 67.619 / 14.813 B, sınırlar 90.000 / 16.000 B. Geç yüklenen modülün hata sonrası açılışı geçti. |
| Yerel geçişler | 180 geçiş, sıfır hata. 10 Calendar açılışının her birinde tek `calendar.read`. 15 turda tek belge, 276–277 dinleyici, başlangıç ve son 276. Harici font isteği izole ortamda engellendi. |

13 BLOCKED kaydı H04-019, H05-001–009, H08-005, H09-004 ve H12-031. Yerel koşucu gerçek backend kanıtı sunmuyor. **Canlı Full Health, Security Scan, gerçek kullanıcı/sağlayıcı ve kota, Deno çalışma zamanı, fiziksel iOS ve Android NOT_RUN.** Saha p75 ve INP ölçülmedi. Test derlemesi canlı uygulama kimliği olmadan yapıldı. Büyük parça ve aynı modülün hem statik hem dinamik içe aktarılması uyarıları sürüyor.

### Mükerrer kayıt ve sınırlar

- İlk Calendar onamında geri döngü SDK’sı açılışta 17 okuma ve sıfır yazma, kayıtta 117 okuma ve beş yazma gösterdi. Kısmi işlemi aynı niyetle sürdürmek 105 okuma ve kalan üç yazmayı yaptı. Bitmiş işlemi kontrol etmek 28 okuma ve sıfır yazma üretti. Olay veya dönem yanıtının kaybı, mevcut kaydı yeniden oluşturmadı.
- Bağımsız Cycle testinde yazma öncesi 429 ve tamamlanmış isteğin tekrarı sıfır yazma yaptı. Kısmi onam işlemi iki eksik yazmayla tamamlandı. Geç/kayıp yanıt ve son okumada 429 durumlarında toplam dört yazma korundu. Günlük akışta NA05, NA138/139 ve AR13–15 aynı oturumda ikinci otomatik atamayı, yetki kaybında başarı bildirimini ve tekrar kullanılamaz kanıtları sınadı.
- **Açık eşzamanlılık sınırı.** [138’deki](SHINKA_FIRST_DAILY_READS_138.md) NA03 iki bağımsız istemcinin aynı anda iki aday oluşturabildiğini gösteriyor. Sistem aynı kazananı seçiyor ve iki adayı da koruyor. İstemciler arası atomik tekillik için sağlayıcı garantisi gerekir. Bu çalışma şemayı değiştirmedi.

### Ara sonuçların kaydı

İlk bağımlılık kapısı, yeni modülü tanımayan native giriş testi, yeni yazma noktalarını tanımayan statik kural, eski CM19 çağrı sayısı ve eski DM22 genel 503 beklentisi başarısız oldu. Giriş testi, dar yazma denetimi ve kesin kod/sayı beklentileri güncellendi. İlk iki geçiş koşusu Calendar ızgarası hazır göründükten sonra henüz başlamamış bir okumayı belge değişiminde kaybetti (`Execution context was destroyed`). [Ölçüm](../../../scripts/measureTransitions.mjs) artık belgeyi değiştirmeden önce okumanın bittiğini ve yüklemenin kapandığını doğruluyor. İlk zaman damgası ve bütçeler korunuyor. Sonraki iki koşu geçti.

İki ön ölçüm dizisinde toplam ortancalar 37,936 → 35,703 ms ve 82,018 → 87,599 ms oldu. Tarayıcı yükü değişirken süre farkının yönü de değişti. Bölüm 2’deki tablo tam paketler bittikten sonraki ayrı koşuyu veriyor. Çağrı ve bayt sayıları sabit kaldı.

## 5. Yayın sırası ve açık işler

**90 okuma hedefi açık.** Test teslimi canlı kabul sağlamıyor. [Yayın adımları](../SHINKA_BASE44_CONTINUATION.md) proje sahibinde.

1. Test’i main’e alın. Kilitli kurulumu, Terms sürümünü ve mevcut Base44 şema/izin envanterini karşılaştırın. Yeni şema, veri taşıma, içerik yükleme veya temizlik gerekmiyor.
2. `journeyAdmission.js` dahil ortak modülleri ve bağlı backend girişlerini aynı sürümden eşitleyin. Oturum, Terms, onboarding, dailyMessage, Calendar ve Health sözleşmelerini doğrulayın.
3. Eşleşen frontend’i yayınlayın. Buildmarker-153 ve HC-147.0 değerlerini kontrol edin.
4. Canlı Full Health’i çalıştırın. Kaydedilen raporu listeden tekrar açıp durumları doğrulayın. Security Scan’i çalıştırın.
5. Kontrollü hesapla aynı 60 saniyelik yolu, geri çekme ve tekrar giriş sonuçlarını, gerçek kota ve fiziksel iOS/Android davranışını ayrıca ölçün.
