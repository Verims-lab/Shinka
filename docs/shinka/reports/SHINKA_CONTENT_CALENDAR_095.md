# 095 — İçerik doğrulaması ve Calendar işleminin kurtarılması

**Buildmarker-095 / HC-094.0 · Test.** Yayımlanmış 094 Full Health kaydı, 29 Kasım 2026 saat 20:23:57 UTC’de başlayan `0f23393d-6001-4d65-9430-387acb5e4488` koşusudur. 160 PASS, 2 FAIL, 0 BLOCKED. İki hata aynı içerik okumasına dayanıyordu. Ay doğrulaması 107 kayıt, sıfır eksik ve sıfır çakışma ile geçti.

## Yayımlanmış uygulama ve kaynak

Build & Environment ekranı 094, HC-093.0 ve PUBLISHED gösterdi. Calendar’ın çalışan backend logu ayrıca `calendar-readback/094` bildirdi. Base44 editöründeki içerik planlayıcı 094’ün ortak `contentIdentity` fonksiyonunu kullanıyordu. Admin işlevinin çalıştırılan doğrulaması beklenen özgün kaynak özetini döndürdü. İçerik endpoint’i dağıtım commit’i bildirmediği için tüm bundle dosyaları için bire bir yayın kimliği doğrulanamadı.

Base44 yönetiminden alınan üç salt okunur referans dışa aktarımı 506 satır içeriyor. Aynı iş alanları ve native ID’lerle hem 093 hem 094 planlayıcısı aynı planı üretti. Admin `dryRun` ve iki ayrı tam `verify` çağrısı HTTP 200 ile CONFLICT döndürdü.

| Entity | Eksik kaynak anahtarı | Tam eşleşme | Çakışma |
|---|---:|---:|---:|
| MessageCategoryLookup | 0 | 6 | 0 |
| MessageCategoryMapping | 0 | 240 | 0 |
| MessagePair | 1 | 259 | 1 |

Tek fark SHF-002’nin Türkçe mesajında. Özgün kaynakta “dakikeleri”, native satırda “dakikaları” yazıyor. Diğer üç hücre, kategori ilişkisi ve aktiflik aynı. Native ID’ler benzersiz. Eksik ve tanınmayan kayıt sayıları aynı çiftin eşleştirilememesinden kaynaklanıyor. OD-008 özgün sözcüğü olası yazım hatası olarak kaydetmişti. Sözcüğün hangi sürümünün bağlayıcı olacağı ürün kararını bekliyor. Canlı satırda değişiklik yapılmadı. Ortak dört metinle kurulan kimlik değişince 094 hangi hücrenin ayrıldığını raporlayamıyordu. 095, benzersiz üç hücre eşleşmesini olası kaynak anahtarına bağlar ve farklı alanı bildirir. Kaynak ve ilişkiler tam eşleşinceye kadar sonuç FAIL kalır.

Özgün workbook özetleri, canlı kayıtlar ve günlük atamaların bağlantıları korunmuştur. Paylaşılan doğrulama her Health case’i için yeniden istek oluşturmaz. Health, hata sayılarıyla en çok 12 güvenli örnek ve sığmayan örnek sayısını saklar. Ham metin, native ID ve kullanıcı bilgileri örnek alanlarına alınmaz. [Referans karşılaştırması](content-calendar-095/reference-replay.json)

## Yayımlanmış Calendar

Yetkili admin hesabında yayımlanmış uygulama üzerinden, boş bir tarihe ekleme yapıldı. İstek HTTP 409 döndürdü. Dönem kaydı oluşmadı, işlem makbuzu PENDING kaldı. Önceki APPLIED ekleme, aynı native dönemi taşıma ve silme işlemleri takvimi yeni makbuzun başlangıç revizyonuna döndürmüştü. 094 aynı revizyonu kullanan bu eski eklemeyi rakip işlem olarak değerlendirdi.

Uygulamada **Check status** ardından **Continue the same change** kullanıldı. Bu UI devam isteği HTTP 429 döndürdü. Platformun bu istek için bildirdiği alt aşama bilinmiyor. Ardından aynı ID ile yapılan ayrı teşhis çağrısı 409 / CALENDAR_ACTION_CONFLICT verdi. 094 bunu CALENDAR_SNAPSHOT aşamasında 1.739 ms olarak bildirdi. Yeni bir salt okunur sorgu aynı makbuzu PENDING, revizyonu değişmemiş ve hedef aydaki kayıt sayısını sıfır gösterdi. Taşıma ve silme için doğrulanmış yeni bir dönem ID’si oluşmadı. Aktif kayıtlar korunmuştur. Yönetim panelinden dönem CRUD yapılmadı. İlk UI isteğinin tam hata süresi mevcut logdan çıkarılamadı. [Hedefli canlı kanıt](content-calendar-095/hosted-094.json)

095 yeni makbuzda, doğrulanmış eski işlemlerin kimlik ve sonuçlarından hesaplanan özeti mevcut fingerprint alanında tutar. Yazma ve sonuç doğrulaması sırasında aynı kanıtı yeniden denetler. Eski bir PENDING eklemesi, bağımsız okunan hesap durumundan aynı eski native dönem ve önceki revizyon zinciri yeniden üretilebiliyorsa özgün ID ile devam edebilir. Belirsiz veya çelişkili geçmiş yazmayı durdurur. Durum kontrolü salt okunurdur. İstemci makbuz oluşmuş olabilecek bir hatada özgün işlemi korur. Yeni şema gerekmez.

094 yerel fixture’ında ekleme, taşıma ve silme 171’er entity okuması ve üçer yazma yaptı. İki bağımsız snapshot ve son kanıt okumaları korunmuştur. 095’in sıradan işleminde ardışık yinelenen kontrolün kaldırılmasıyla 168 okuma ve üç yazma ölçüldü. Terms kontrolü dahil edilince 189 → 185. Bu sayılar canlı süre ölçümü değildir. [094 aşama sayaçları](content-calendar-095/calendar-094-local.json)

Aynı sentetik native kayıtlarla yapılan yükseltme testinde 094 ekleme isteği 409 verdi. 094’ün özgün PENDING makbuzu 095’e taşındığında durum sorgusu sıfır yazma yaptı. Açık devam, bir dönem oluşturdu ve aynı makbuzu tamamladı. Taşıma native ID’yi korudu, silme sonrası okumada test dönemi kalmadı. Önceki makbuzlar korundu. [İki sürümle yerel yürütme](content-calendar-095/calendar-upgrade-local.json)

## Yerel kalite ve Health

Chromium ve WebKit tam Foundation koşularında 843/843 test geçti. İki motorda sayfa hatası sıfır. Typecheck, lint, build, Repo Health, son beş paket kontrolü ve npm bağımlılık ağacı geçti. npm audit geliştirme bağımlılıkları dahil sıfır bilinen açık bildirdi. Giriş JS 150.434 / 165.000, CSS 13.207 / 16.000 gzip bayt. 188 Health case içinde 7 güncelleme, 0 ekleme, 0 silme var. İlk koşudaki T21 bulgusu yürütme kaydında korundu.

## Yayın ve kabul

1. Yayın sahibi Test teslimini main’e aldıktan sonra aynı commit’ten shared kodu ve ona bağlı girişleri birlikte senkronize eder (calendar, contentLibrary, dailyMessage, validateContentArtifacts, internalHealth, applicationSession, accountPrivacy, adminTestTools, domainAccess, notificationSchedule, onboarding, pattern, termsAcceptance, you). Ardından eşleşen frontend’i yayımlar.
2. Build & Environment’da 095 / HC-094.0 ve Calendar logunda calendar-readback/095 doğrulanır. İçerik için tam admin verify sonucunda kaynak anahtarları, alanlar ve ilişkiler incelenir. SHF-002 kararı beklerken bu kontrolün gerçek farkı FAIL olarak göstermesi beklenir.
3. Aynı hesapta Calendar açılır. **Check status → Continue the same change** ile mevcut makbuz kullanılır. Ekleme doğrulanırsa yeniden açılışta aynı native dönem ID’si kontrol edilir. Yalnız bu test kaydı uygun başka tarihe taşınır, ID ve tekillik doğrulanır, ardından silinip yokluğu yeniden okunur. Durum çelişkili kalırsa aynı makbuzun tanısı saklanır.

[095 yerel yürütme kaydı](content-calendar-095/execution.json)

**30 Kasım 2026 güncellemesi.** Ürün sahibi OD-008 için “dakikaları” yazımını onayladı. Aynı Calendar ekleme işlemi yayımlanmış 095 üzerinde APPLIED olarak doğrulandı. Güncel içerik ve Calendar kanıtları sonraki teslim kaydındadır. [096 takip raporu](SHINKA_HOSTED_FOLLOWUP_096.md)
