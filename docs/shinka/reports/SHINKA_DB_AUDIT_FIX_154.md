# Shinka veri mimarisi incelemesi ve düzeltmeleri

30 Aralık 2026 · Buildmarker-154 · HC-148.0 · Test

## Kapsam ve kanıt sınırı

Verims-lab/Shinka için ilk fetch sonrasında Test ve origin/Test `dca44b4` (153, HC-147.0), origin/main `e1316d4` (PR 138) idi. Test, main'in aynı içerikli birleştirme commit'ine fast-forward edildi. Karşılaştırma tabanı `e1316d4f2896b39848926159f8869ccb177eb4e7`. Çalışma başında izlenen yerel değişiklik ve yayımlanmamış commit yoktu. Önceki raporlar, yerel kanıtlar ve AGENTS.md korundu. Dal için sahibin Test talimatı uygulandı.

**Kaynakta** 20 ürün + 9 operasyonel → 16 ürün + 8 operasyonel. Her iki tarafta ayrıca native User uzantısı var. Altı fiziksel tanım çıktı, bir tanım eklendi. Ürün sözlüğünde 99 alan ve 18 mantıksal ilişki var. Ek özel profil alanı yalnız sunucuda. **Base44'te** aynı anda eşdeğer bir geçiş yapılmadı. Yayımlanmış eski akışların ihtiyaç duyduğu tanımlar yerinde.

Shinka uygulama kimliği `6ad5190f4845d4e3af03b420`, dashboard üzerinden salt okunur kontrol edildi. 30 Aralık yaklaşık 14.29 UTC'deki Data görünümünde 29 özel tablo adı kaynakla eşleşti. Users görünümünde beş hesap ve Sariverim'in admin rolü görüldü. Profil, tercihler, günlük atama, Calendar makbuzu ve tahmin için görünen iş sütunları sırasıyla 12, 6, 6, 13 ve 6 idi. Envanterdeki sayılar o andaki panel sayılarıdır. Panel, tam JSONC, gizli alanlar, gerçek RLS, saklı eski anahtarlar veya eşzamanlı çalışma garantileri için kanıt sağlamıyor. Yerel CLI kimlik doğrulaması ve doğrulanmış veri ortamı yoktu. Git Test, Preview veya editör dalından ayrı bir DB çıkarımı yapılmadı. Hesap, OAuth, içerik, Ay verisi veya hosted kayıt değişikliği yapılmadı. Tekrar giriş henüz sınanmadı.

## İlişkiler

Oklar bağımlılığı gösterir. Bunlar otomatik yabancı anahtar ya da zincirleme silme taahhüdü içermez.

```text
153 / gözlenen envanter
User.id
  ├─ UserProfile + UserPreferences → onboarding kararı
  ├─ UserTermsAcceptance ← WelcomeTermsIntent
  ├─ AdminTestOperation [hedef, aktör] → AdminAuditLog
  ├─ UserPrivacyRequest ← PrivacyRecoveryReceipt
  ├─ UserHealthConsent + UserHealthConsentEvent
  │    └─ DataProtectionEvent ← HealthDataDeletionJob
  ├─ UserCalendarAction → UserPeriodRecord + UserCycleSettings
  │    └─ tanımlı türevler: UserCyclePrediction, UserCyclePhaseDay, CyclePhaseLookup
  └─ UserDailyMessage → MessagePair → MessageCategoryLookup ← MessageCategoryMapping
       ├─ NotificationDelivery ← NotificationSchedule
       └─ tanımlı türev: UserPatternSummary
Ortak zaman kaynağı MoonPhaseLookup · GeoNamesDailyQuota · InternalHealthRun · SystemErrorLog
```

```text
154 / kaynak hedefi
User.id → UserProfile (ACTIVE, günlük oluşturma izni) + UserPreferences
        → UserTermsAcceptance ← WelcomeTermsIntent
        → OwnerRestriction
            ├─ target_id / actor_id → AdminAuditLog
            └─ user_id ← PrivacyRecoveryReceipt.request_id → kısıt satırının id'si
        → UserHealthConsent ↔ UserHealthConsentEvent
            └─ DataProtectionEvent ← HealthDataDeletionJob.protection_event_id
        → UserCalendarAction → UserPeriodRecord + UserCycleSettings
            └─ Calendar hesaplaması → tahmin ve faz yanıtları
        → UserDailyMessage → MessagePair → MessageCategoryLookup ← MessageCategoryMapping
            ├─ NotificationDelivery.daily_message_id ← zamanlayıcı (NotificationSchedule)
            └─ Pattern hesaplaması ← MoonPhaseLookup / kategori / günlük geçmişi
Ortak zaman kaynağı MoonPhaseLookup · GeoNamesDailyQuota · InternalHealthRun · SystemErrorLog
```

Native `User.id` oturumdan gelir. `user_id` iş kaydının sahibidir. `id` bir fiziksel satırı seçer. `action_id`, `operation_id` ve `request_key` tek bir niyeti yeniden bulur. Makbuz, içerik ID'si ve kullanıcıdan gelen alanlar kendi başlarına yetki sağlamaz. Örneğin gizlilik kurtarma bağı `request_id` ile ilgili kısıt satırına gider. Admin talebinin `request_id` değeri o admin işleminin `operation_id` değeridir.

## Tablo bazında kararlar

Modüller aksi belirtilmedikçe `base44/shared` altındadır. **H** sahibin hesap silme akışındaki `privacyAccountDeletion`, `privacyRepository` ve sahiplik doğrulamalı `ownedCleanup` işlemlerini, **G** `privacyWithdrawal` sağlık temizliğini, **T** `adminTestRepository` sınırlı test silmesini gösterir. Tabloya göre silme kapsamı farklıdır. “Yok” normal uygulama akışında fiziksel silici bulunmadığını gösterir. Anahtarlar mantıksaldır. Özel erişim ilkeleri için [güvenlik](../SHINKA_SECURITY_PRIVACY.md), alanlar için [sözlük](../SHINKA_DATA_MODEL.md) geçerlidir.

| Tablo | Panel | Sahip, anahtar, büyüme ve otorite | Okuma, yazma ve silme yolu | Karar ve baskın maliyet |
|---|---:|---|---|---|
| User | 5 | Native id, kişi başına kimlik ve rol | auth.me, nativeDomainGuard, adminTestRepository, sağlayıcı, H/T | Koru. Özel kişi kopyası yok. Gerçek oturum ve son admin koruması gerekli. |
| UserProfile | 2 | Sahip başına güncel doğum, yer, Sun ve aktiflik | base44OnboardingAdapter, youRepository, dailyMessageOperation, dailyClaim, H/T | Koru. Yer anlık görüntüsü dış servise sürekli dönüşü önler. Yalnız günlük izin 32 karakterle sınırlı. |
| UserPreferences | 2 | Sahip başına güncel dil, tema, bildirim ve bölge | base44OnboardingAdapter, youRepository, notificationOwner, H/T | Koru. Kısmi kurulum ve sık ayar yazımı profil ve günlük kilitle çakışmamalı. |
| UserTermsAcceptance | 2 | Sahip ve sürüm, hukuki kabul kanıtı | termsAcceptance, native giriş ve yazma denetimleri, H | Koru. Güncel sürüm değişimi gerçek bir bariyer. Profil bayrağına kopyalanmadı. |
| WelcomeTermsIntent | 1 | Geçici OAuth öncesi özet, sürüm, son tarih ve bağ | welcomeTermsIntent oluşturma, bağlama ve süresi geçenleri temizleme, termsAcceptance | Koru. Kabul kanıtıyla ömrü ve sahibi farklı. |
| AdminTestOperation | 0 | Hedef, aktör, işlem, aşama, eski reset ve silme engeli | Önce adminTestRepository, adminTestAudit, nativeTestJournal ve H | Birleştir. Ayrı hedef sorgusu ve eski fiziksel yol kaldırıldı. |
| UserPrivacyRequest | 0 | Sahip + istek, geri çekme ve hesap silme ilerlemesi | Önce privacyOperation, privacyRepository, privacyAccountDeletion | Birleştir. Aynı erişimde ikinci tarama gerekmiyor. |
| OwnerRestriction | yeni | Sahip veya hedef + işlem, ortak durum, varyanta özgü delil ve aşamalar | adminTestRepository.restrictions, nativeTestJournal, privacyRepository, privacyOperation, H kapsamında ayrı sahip denetimi | Yeni tek kısıt kaynağı. Güncel erişimde bitmiş çekilmeyi dışla, silme engelini bırak. Kişi başına geçmişi profil metnine ekleme. |
| PrivacyRecoveryReceipt | 0 | token_hash → istek satırı, süreli ve sınırlı | privacyRepository oluşturur ve doğrular, H eski makbuzları temizler | Koru. Oturumu kaybolmuş isteğin yeniden doğrulanması gerekir. |
| UserHealthConsent | 1 | Sahip başına güncel onam, sürüm ve anlar | onboardingConsent, nativeCalendarGrant, base44CalendarReader, privacyWithdrawal, H | Koru. En son olaydan izin türetilmez. |
| UserHealthConsentEvent | 1 | Sahip + tür + an + sürüm başına geçmiş kanıt | onboardingConsent, nativeCalendarGrant, calendarOperation, privacyWithdrawal, H | Koru. Aynı an ve sürüm kesinti sonrasında bağımsız delildir. |
| DataProtectionEvent | 0 | Sahip ve koruma talebi başına kanıt | privacyWithdrawal, privacyRepository, adminTestRepository etki kontrolü, H | Koru. İş durumuyla kanıtı ayırır. |
| HealthDataDeletionJob | 0 | Sahip + protection_event_id, iş başına deneme ve ilerleme | privacyWithdrawal, base44CalendarReader, dailyMessageOperation, nativeCalendarGrant, H | Koru. Bitmemiş temizliği sınırlı sorgula. Yeni onamla yarışan eski işi görünür tut. |
| UserCalendarAction | 2 | Sahip + action_id, niyet, revizyonlar, dönem ve ilk izin bağlantısı | calendarOperation, nativeCalendarClient, G/H/T | Koru. Eski dönem ve revizyonlar kayıp yanıt ile yeniden kullanılan revizyonu ayırır. |
| UserPeriodRecord | 1 | Sahip + yerel başlangıç, dönem başına olgu | base44CalendarReader, nativeCalendarClient, base44OnboardingAdapter, G/H/T | Koru. Aksiyon makbuzu görünür dönemin yerini alamaz. |
| UserCycleSettings | 0 | Sahip başına isteğe bağlı güncel süreler | base44OnboardingAdapter, base44CalendarReader, dailyCycle, G/H/T | Koru. İzin kapsamı profilden ayrı. Eksik değer için hesap varsayılanı DB'ye yazılmaz. |
| UserCyclePrediction | 0 | Sahip ve tahmin aralığı, aynı kaynaklardan yeniden üretilebilir | calendarCalculation ve calendarState çıktısı, kalıcı okuma/yazma/silme yok | Tabloyu kaldır. Güncelliğini yitiren sonuç kopyası gerekmez. |
| UserCyclePhaseDay | 0 | Gün başına faz türevi | calendarCalculation ve calendarState çıktısı, kalıcı işlem yok | Tabloyu kaldır. Günlük doğrusal büyüme ve temizlik yolu kalkar. |
| CyclePhaseLookup | 0 | Paylaşılan faz sözlüğü tanımı | Hesap kodu, etkin depolama tüketicisi yok | Kaldır. Faz kuralları ve kategori kodları hesapta kalır. |
| UserPatternSummary | 0 | Sahip ve aralığa göre özet | patternReader, patternCalculation, patternService çıktısı, kalıcı işlem yok | Tabloyu kaldır. İkinci otorite ve geçersizleştirme ihtiyacı yok. |
| UserDailyMessage | 3 | Sahip + yerel gün, saat dilimi, kategori ve çift referansı, üretim anı | dailyMessageOperation, nativeDailyPersistence, patternReader, notificationDelivery, H | Koru. Geçmiş metin kopyasız. Yeni yazımdan önce profil izni, mevcut aday için kararlı seçim. |
| MessageCategoryLookup | 6 | Ortak kod ve iki dilde ad, sınırlı sözlük | contentLibraryOperation içe alımı, dailyContent ve Pattern okuma, silici yok | Koru. Görünür adlar geçmişte kopyalanmaz. |
| MessageCategoryMapping | 240 | Güneş × Ay × faz kodları → kategori, ortak karar matrisi | contentImportPlan, contentLibraryOperation, dailySelectionLibrary, silici yok | Koru. Çapraz doğrulamanın büyük okuma yükü var. Eksik veya çelişkili kayıt seçime girmemeli. |
| MessagePair | 260 | Kategori ve etkinlik, iki dilde onaylı metin ve öneri | contentLibraryOperation, dailyContent, dailySelectionLibrary, notificationDelivery, silici yok | Koru. Tarihçe mevcut ID'ye bağlı. Seçim kümesi pahalı, istemci önbelleğine emanet edilmedi. |
| MoonPhaseLookup | 112 | Ortak UTC aralıkları, takvim kapsamıyla büyür | moonImport, moonIntervals, günlük seçim ve Pattern, silici yok | Koru. Faz kodu ile gerçek zaman aralığı farklı işlevler görür. |
| NotificationDelivery | 0 | Sahip + günlük satır + tür, dağıtım ve deneme geçmişi | notificationDelivery, notificationScheduler, T bekleyeni durdurur, H siler | Koru. Sağlayıcı kapalıyken de deneme ve belirsiz sonuç yönetimi gerekir. |
| NotificationSchedule | 0 | Ortak schedule_key başına zamanlayıcı imleci | notificationScheduler okur ve yazar, silici yok | Koru. Planlı, varsayılan kapalı işçinin sayfalama kontrolü. |
| AdminAuditLog | 1 | Aktör, hedef ve eylem başına iz | adminTestAudit, domainAudit, adminTestRepository, H | Koru. Yürütme durumundan bağımsız kanıt. İki yönlü sahiplik taraması yalnız ilgili araçta. |
| SystemErrorLog | 0 | Kişisel içeriksiz hata kodu ve korelasyon, hata başına | domainAccess.adminRead, domainAudit.createSystemErrorEntry kayıt üreticisi, aktif kalıcı yazıcı veya silici yok | Koru. Ayrıcalıklı teşhis ve redaksiyon sözleşmesi açık. Olağan kullanıcı yolunda maliyet yok. |
| GeoNamesDailyQuota | 1 | Uygulama scope, revision, window_hour, en çok 25 kova | geonamesDailyQuota okur ve koşullu günceller, satır silinmez | Dönüştür. Eski quota_date ve count son şemadan çıktı. Mevcut krediler korunur. |
| InternalHealthRun | 1 | run_id başına sürüm, sonuç ve kanıt referansı | internalHealthOperations, healthPersistence, healthRetention | Koru. Denetimli saklama, liste özeti ve detay ayrımı. Tarihsel başarısızlıklar korunur. |

## Seçim ve güvenlik

- 142/143 kullanıcı durumu prototipi yeniden çalıştırıldı. Bir native kullanıcı okumasına indirgeme kazancı cazip. Ancak kullanıcı rolüyle aynı belgede sağlık, hukuki kabul ve silme durumunu birleştirmek, normal ayar yazımıyla yarışma, alan yetkisi ve ikinci otorite riski getiriyor. Hosted alan yetkileri ve koşullu yazım kanıtı olmadan bu çözüm seçilmedi. Prototip izole deney olarak kaldı. Tamamlanan kullanıcı için gerçek yerel yol 8'den 7 fiziksel çağrıya indi.
- Kurulum kararı için `applicationSession` ve onboarding akışı güncel kayıtları değerlendirir. Profil, tercihler ve ilk kalıcı günlük sonuç birbirinin yerine geçmez. Yarım, yeni ve tamamlanmış kullanıcılar ayrılır. Profilde yeni bir “tamamlandı” bayrağı yok. `nativeYouClient` profil okuma/yazma akışında kısıtları tek sunucu değerlendirmesinde toplar.
- `adminTestRepository.restrictions` bir `$or` sorgusuyla hedefe ait yönetim satırlarını ve ilgili kişisel engelleri getirir. `userLifecycle`, `nativeDomainGuard`, `nativeWriteChecks`, `notificationOwner` ve `onboardingCycleAccess` bu modeli kullanır. Profilde aktiflik, oturum kimliği, Terms sürümü ve gerekiyorsa sağlık yetkisi sunucuda denetlenir. Karışık aktör/sahip satırı, beklenmeyen biçim ve birden çok etkin işlem reddedilir. Normal erişimde tamamlanmış sağlık geri çekme geçmişi dışarıda kalır. Oturum revizyonu ve kurtarma geçmişi gerektiğinde açıkça okur. Tamamlanmış test hesap silme engeli korunur. Eski reset komutu 410, eski engeller okunabilir. Admin silmesi ve kişinin kendi hesabını silmesi farklı kapsamları korur.
- Sağlıkta etkin izin, eşleşen olay ve açık silme işi ayrı kanıttır. Calendar ilk izinde makbuz, izin, olay, dönem ve makbuz tamamlama arasındaki kesintileri aynı niyet ve bağımsız okuma ile çözer. Salt okuma onam, kayıp dönem veya işlem tamamlama üretmez. `INACTIVE` ve `NATIVE_REMOVAL_PENDING` sınırları kimlik silme öncesindedir. `PLATFORM_PENDING` nihai fiziksel silme iddiası taşımaz.
- `domainSchemas`, `domainSourceReceipt`, `domainContract`, `domainValidation`, erişim listeleri, JSONC, güvenlik, native readiness ve frontend tüketicileri aynı envantere taşındı. Kaynak çalışma kitabının eski satırları tarihsel girdi olarak filtrelendi. `DERIVED_SHAPES` ve `validateProjection` yalnız çıktı doğrular. Pattern servisindeki eski depolama yolu ve silme listelerindeki türev bağımlılıkları kaldırıldı. Sentetik transaction deneyi veya tarihsel test verisi fiziksel tablo talebi oluşturmaz.
- Yeni kalıcı paralel okuma/yazma katmanı yok. Birleşen tabloda yönetim ve gizlilik farklı satırlar olarak yaşar. Durum türü, değişken alanların varlığı ve kimlik denetimleri iki yazıcının birbirinin işini sahiplenmesini önler. Bu yapıda hukuki ve sağlık geçmişi kullanıcı belgesini büyütmez. Büyük alanlar ve kapalı bildirim sağlayıcısı sırf panelde az kayıt görüldüğü için silinmedi.

## Platform ve günlük atama

[Base44 eşzamanlı güncelleme sözleşmesi](https://docs.base44.com/developers/backend/resources/entities/entity-schemas#concurrent-updates) mevcut tek satırda düz id ile ek koşullu `updateMany` kullanımını destekliyor. Şema üzerindeki doğal anahtar, ilişki veya `unique_fields` işaretlerine veritabanı garantisi yüklenmedi. Dağıtılmış transaction, çok satırlı atomiklik veya özel indeks varsayılmadı. [SDK veri kılavuzunda](https://docs.base44.com/developers/references/sdk/getting-started/work-with-data) doğal veya bileşik anahtarlı toplu upsert (500'e kadar), alan seçimi, sıralama ve sayfalama var. Eşzamanlı ilk eklemeyi upsert ile tekilleştirmek güvenli değil. [Silme davranışı](https://docs.base44.com/developers/skills/base44-sdk/references/entities) aktif kümeden kalkma ile platformdaki kalıcı imhayı ayırmayı gerektiriyor.

Kurulu ön yüz SDK 0.8.75 ve backend 0.8.54 / 0.8.57 için `dist/modules/entities.js` ve yerel HTTP istekleri denetlendi. Bilinen satırda `get(id)`, sahip anahtarında filtre ve doğrulama, gerekli sütunlar için `filter(query, sort, limit, skip, fields)` kullanılıyor. Yeni dokümandaki cursor seçeneği kurulu her sürüm için varsayılmadı. Sayfalı taramalarda sınırlı sonuç, kimlik, sıra ve tekrar denetimi korunuyor. Doğal anahtar sorgusunun tek satır döndürmesi uygulama tarafından doğrulanır.

1. `nativeDailyPersistence` önceden var olan geçerli gün sonucunu okuyup seçer. Çok aday varsa en erken `generated_at` ve kararlı ID sıralaması korunur. Sonradan görünür olan eski bir aday seçimi değiştirebilir. Eski satırlar silinmez.
2. Yeni aday için `dailyClaim` önceden var olan, bağımsız doğrulanmış tek ACTIVE profilin `id`, `user_id`, aktiflik ve gözlenen `daily_claims` değerini (ilk kullanımda null) birlikte sınar. Üç sıralı yerel tarih, bölge değişiminde eski güne geri yazmayı sınırlar. Bozuk değer, eşleşmeyen sahip, kapsam dışı tarih veya belirsiz yanıt yazım hakkı vermez. Sadece `success=true`, `has_more=false` ve `updated=1` kazandırır. Sıfır güncellemede kazanan yeniden okunur. İzin, DTO veya profil düzenleme girdisi olamaz.
3. Kazanan yeniden yetkilendirilerek oluşturur. İki istemci veya zamanlayıcı ile Home yarışında kaybeden, görünür sonucu kullanır veya `DAILY_READBACK_CONFLICT` alır. Kayıp yanıtta izin otomatik kaldırılmaz. İzin alındıktan sonra oluşturma gerçekleşmezse gün sonuçsuz kalabilir. Bu durumda salt doğrulama ve operatör incelemesi gerekir. Eksik sonuç kurulumu tamamlamaz. Aktif günlük belge veya yetki belirlenemiyorsa yeniden create gönderilmez.
4. Bu protokol kararlı profil ve belgelenen koşullu yazım altında yeni gönderimleri sınırlar. Fiziksel benzersizlik, profil ve günlük satır arasında transaction veya tam bir kez teslim garantisi vermez. Barındırılan ortamda iki bağımsız istemci, eksik alanın null ile eşleşmesi, güncel önceki değer ve gerçek HTTP yanıtı ayrıca denenmeli.

## Önce ve sonra

[Ayrıntılı sayımlar ve süre örnekleri](SHINKA_DB_MEASUREMENTS_154.json) · Node 26.0.0 · UTC saati sabit veri fikstürü · aynı yol ve aynı ölçüm aracı. Hücrelerde 153 → 154, tek değer değişmemiştir. Nokta binlik ayırıcı, virgül ondalık ayırıcıdır. Kota `filter` ve `count` toplamıdır. Fiziksel SDK sayısı kota + get + auth.me + yazmadır. İlk sütundaki işlev çağrısı SDK toplamına ayrıca eklenmez.

| Akış | Backend function | Kota | get | auth.me | Yazma | Fiziksel SDK | Bayt | Ortanca ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Onboarding | 9 | 64 → 50 | 9 | 14 | 5 | 92 → 78 | 16.749 → 17.115 | 50,433 → 65,534 |
| İlk Shinka | 1 | 26 → 25 | 5 → 6 | 4 → 5 | 1 → 2 | 36 → 38 | 77.982 → 79.424 | 13,239 → 15,384 |
| Calendar ilk açılış | 1 | 13 → 11 | 2 | 2 | 0 | 17 → 15 | 2.790 → 2.866 | 3,835 → 5,087 |
| Calendar ilk onamlı ekleme | 1 | 93 → 79 | 12 | 12 | 5 | 122 → 108 | 25.890 → 26.375 | 10,826 → 11,433 |
| Birleşik yolculuk | 12 | 196 → 165 | 28 → 29 | 32 → 33 | 11 → 12 | 267 → 239 | 123.411 → 125.780 | 77,532 → 107,808 |
| Tamamlanmış kullanıcı | 1 | 6 → 5 | 1 | 1 | 0 | 8 → 7 | 1.895 → 1.961 | 1,431 → 1,205 |
| Home | 1 | 11 → 9 | 2 | 2 | 0 | 15 → 13 | 3.747 → 3.866 | 1,983 → 1,334 |
| Calendar onamlı okuma | 1 | 24 → 22 | 2 | 2 | 0 | 28 → 26 | 5.250 → 5.361 | 3,108 → 2,243 |
| Pattern tema | 1 | 13 → 11 | 0 | 2 | 0 | 15 → 13 | 4.145 → 4.277 | 2,546 → 2,332 |
| Pattern Ay | 1 | 11 → 9 | 0 | 2 | 0 | 13 → 11 | 2.825 → 2.957 | 0,760 → 0,803 |
| Profil | 1 | 19 → 11 | 0 | 2 | 0 | 21 → 13 | 4.136 → 3.446 | 3,395 → 4,524 |
| Gizlilik | 1 | 4 → 3 | 0 | 2 | 0 | 6 → 5 | 827 → 782 | 0,775 → 1,163 |
| Bağımsız Cycle Bitir | 1 | 64 → 54 | 10 | 10 | 4 | 88 → 78 | 6.755 → 6.735 | 155,800 → 218,100 |

Birleşik yolculuk yalnız ilk dört satırı kapsar. Ek okuma senaryoları bağımsızdır. Bunlar için yazma sayısının sıfır olduğu ve test tablolarının değişmediği doğrulandı. Bağımsız tam Cycle Bitir aynı yolculuğa eklenmez. Ayarlı ve onamlı Cycle akışında get ve auth dahil 84 okuma → 74 okuma, dört yazma sabit. Calendar ilk onamlı kayıt ise 117 → 103 toplam okuma, beş yazma sabit. Bu ayrım, 93 → 79 kota değerinin kapsamını da açıklar.

**90 okuma hedefi karşılanmadı.** 60 saniyelik aynı pencereye tüm iş dahil edildi. 195 filtre + 1 count → 164 filtre + 1 count. Toplam kota maliyeti %15,8, fiziksel çağrı sayısı %10,5 azaldı. Kazanç esas olarak 32 yönetim + 35 gizlilik sorgusunun yerine 36 kısıt sorgusu gelmesinden doğdu. İlk Shinka için koruyucu profil yazımı ve taze kimlik kontrolü eklendi. Bu adımın fiziksel maliyeti iki çağrı arttı. Yazmalar toplamda bir arttı. Bekleme, başka pencereye kaydırma veya hedef yükseltme yok.

| 154 birleşik yolculukta kalan kota | Okuma | Güvenlik ve tutarlılık gerekçesi |
|---|---:|---|
| Kısıt 36 + Terms 32 + profil 25 | 93 | Kimlik değişimi, silme, kabul sürümü, aktiflik ve yazım öncesi/sonrası taze karar. Tek başına bu grup hedefi geçiyor. |
| Onam 14 + açık sağlık işi 12 + olay 7 + Calendar makbuzu 8 + dönem 4 + ayarlar 3 | 48 | İlk izin, kayıt, yarım işlem ve bağımsız sonuç doğrulaması. |
| Native User filtresi 5 + tercihler 6 + günlük 6 + içerik ve Ay 4 + Welcome 3 | 24 | Kimlik varlığı, yerel gün, önceki seçimler, sözlük ve giriş bağlama. |
| Toplam | 165 | Hedefin 75 üzerinde. |

Kalan farkı yalnızca işlev içi çağrıları silerek güvenli biçimde kapatacak bir platform garantisi bulunamadı. Ayrı işlevler arasında izin taşımak, devam eden silme veya yeni sürümü atlayabilir. Uygulama onayını ya da platformda kanıtlanmamış tek profil otoritesini kullanarak test yeşile çevrilmedi.

Tek izli yürütmede SDK argüman ve sonuçlarının UTF-8 JSON büyüklüğü toplandı. Başlıklar, TLS ve OAuth dahil değil. Kullanıcıya dönen yanıt boyutu JSON dosyasında ayrıca yer alır. Kısıt sorgusunun daha geniş şekliyle birleşik yük 2.369 bayt arttı. Kategori eşleme ve çift listesi okumaları yaklaşık 70 KB tutuyor. Onaylı matrisin eşsizliği ve çapraz bağları denetlenmeye devam ediyor. Bağımsız Cycle için SDK loopback yanıt gövdeleri ölçüldü, boyutu diğer satırlarla toplanamaz.

İki sürüm dönüşümlü çalıştırıldı. Her sürümde yedi izsiz handler ölçümünün ortancası alındı. Cycle için altı bağımsız SDK loopback örneği kullanıldı. Aşamaların ortancaları toplama eşit olmak zorunda değil. Eşzamanlı tarayıcı testleri altında birleşik ortanca 77,532 → 107,808 ms oldu. Çağrılar azalırken bu örneklerde süre kötüleşti. Canlı ağ hızlanması ya da platform kredisi sonucu çıkarılamaz.

Tarayıcılar tamamlandıktan sonra iki sürüm aynı sayıda örnekle yeniden ölçüldü. JSON dosyasındaki `followUpTiming` altında her akışın ikinci seri süreleri var. İlk serideki tüm çağrı sayıları, yöntem kırılımları ve bayt değerleriyle eşitlik ayrıca sınandı. Daha sakin koşulda birleşik ortanca 30,185 → 30,322 ms, ilk onam 4,339 → 4,580 ms ve bağımsız Cycle 54,6 → 53,4 ms oldu. Bu dağılımla belirgin bir süre iyileşmesi çıkarılamaz.

Tekrar üretim için `e1316d4` içeriğini ayrı bir dizine çıkarıp aynı 154 ölçüm aracında aşağıdaki kaynak yollarını kullan. 154 örneği için kaynak değişkenini kaldır. İzleme ek yükü nedeniyle süre ölçümünde `--trace-costs` kullanma. İki sürümde de aynı SDK sürümlerini ve sabit senaryoyu koru.

```sh
ONBOARDING_METRICS_FIXTURE=1 ONBOARDING_JOURNEY_SOURCE="$BASELINE" node scripts/measureOnboardingJourney.mjs --with-calendar --access-flows --trace-costs
CYCLE_SOURCE="$BASELINE" CYCLE_SDK_ROOT="$SDK_0_8_54" CYCLE_OUTPUT="$SEPARATE_OUTPUT" node scripts/measureCycleFinish.mjs
```

## Geçiş, doğrulama ve geri dönüş

[Dağıtım sırası, komutlar ve geri dönüş sınırı](../SHINKA_BASE44_CONTINUATION.md) · [CLI ortam seçimi](https://docs.base44.com/developers/references/cli/commands/exec) · [tam şema senkronizasyonu](https://docs.base44.com/developers/references/cli/commands/entities-push)

- `prepareSchemaStage.mjs` incelemeye açık iki ayrı dizin oluşturur. `expand` tam 153 tabanını korur, yeni tabloyu ve isteğe bağlı profil alanını ekler. Toplam 31 tanım. `final` 25 tanım. Yerel üretim ve sentetik karşılaştırma geçti. Hiçbir aşama otomatik publish veya uzak yazım yapmaz.
- Uygulama ve veri ortamı ayrı doğrulanmalı. Dağıtımdan önce dışa aktarılan şema, aktif admin erişimi, sağlayıcı ve içerik kaynakları doğrulanmalı. Eski ve yeni yazıcıları geçiş sırasında durdur. İlk aşamada yalnız eklemeler uygulanabilir. `check-storage.ts` altı eski kaynak ve yeni kısıt kaynağında sıfır satır, beklenen örnekler, benzersiz profil ve tercih sahipleri, admin ve kota kontrolünü iki okumada yapar. Admin varlığı Sariverim kimliğinin bağımsız onayı yerine geçmez.
- Mevcut panel sayıları yeniden doğrulanırsa taşınacak satır sayısı sıfırdır. Yeni işlem, dolu eski kaynak, kimlik veya sayaç sapmasında dur. İncelenmemiş kaydı silme veya otomatik sıfırlama. Satır çıkarsa içeriği ve ilişkileriyle ayrıca eşleştirmeden geçişe devam edilmez.
- Eşleşen backend ve frontend yayını sonrasında önce salt okuma tekrarlanır. Gerekliyse genişletilmiş şema üzerindeki `cleanup-quota.ts` bir kayıtta yalnız eski iki alanı koşullu kaldırır. Son değer ve mevcut kovalar yeniden okunur. Kayıp yanıtta önce yeniden inceleme gerekir. Tekrarda değişiklik yoksa yazma yok. Eski anahtarların gerçek varlığı ve fiziksel yokluğu henüz kanıtlanmadı.
- Son boşluk ve sayaç doğrulamasından sonra daraltma ve yeniden dışa aktarım yapılabilir. Kaynak JSONC'den kaldırma platform verisini imha etmez. Yeni düzene yazıldıktan sonra eski sürüme doğrudan dönmek kısıtları görünmez kılabilir. Engelleri ve günlük izinleri uzlaştırmadan geri dönüş yapılmamalı.
- **Hosted durum** · CLI geçişi, gerçek CAS, doğrudan CRUD reddi, yeniden giriş, iki cihaz eşzamanlılığı, fiziksel eski alan/tablo kontrolü, Full Health ve Security Scan NOT_RUN. Main birleştirmesi ve publish sahibinde.

## Health, testler ve izlenebilirlik

[HC-148.0 planı](../SHINKA_RELEASE_HEALTH_CHECK.md) ve [geliştirme notları](../SHINKA_DEVELOPMENT_NOTES.md) güncellendi. 17 suite, 193 benzersiz kayıt, 178 güncel, 162 uygulama içi, 16 yalnız yerel ve 15 dış kanıt gerektiren kayıt var. `localRegressionRequirements` toplam 32 bağlantıdan oluşuyor. 16'sı yalnız yerel, 16'sı tamamlayıcı. Bunlar ayrı birer yeni case olarak sayılmadı. Hiçbir case emekliye ayrılmadı. Kaldırılan tabloya ait eski depolama beklentisinin yerini, fiziksel erişimin yapılmaması ve aynı iş sonucunun doğrulanması aldı.

| Değişiklik ve kaynak | Güncel belge | Health ve çalıştırılan doğrulama |
|---|---|---|
| domainSchemas, domainContract, domainValidation, domainAccess, JSONC ve güvenli çıktı | [Veri modeli](../SHINKA_DATA_MODEL.md), [mimari](../SHINKA_TECHNICAL_ARCHITECTURE.md) | H04-001/002/004/007/008/010/015, D01/02/03/08/10/11/12/19/24. H04-006 dış kanıt kapsamını korur. |
| adminTestRepository, privacyRepository, nativeWriteChecks, oturum ve profil | [Güvenlik](../SHINKA_SECURITY_PRIVACY.md), [iş akışı](../SHINKA_BUSINESS_FLOW.md) | H04-018, H11-001/003, H12-045/046/047, yeni NA154A, PR02/05, AT16, YT18 ve AR01–15. Karışık sahip, kapalı silme, çekilme ve hesap değişikliği korunur. |
| nativeCalendarGrant, calendarReadContext, dönem ve kurtarma makbuzları | [İş akışı](../SHINKA_BUSINESS_FLOW.md), [Health](../SHINKA_RELEASE_HEALTH_CHECK.md) | H08-004/007, CG01 ve yeni CG154. Beş sınır × önce/sonra × 429/503/504 = 30 kesinti. Tek niyet, tek izin, tek olay, tek dönem ve salt kontrol doğrulandı. CG06 SDK, CM19 onamlı okuma sınırı 28 → 26. |
| dailyClaim, nativeDailyPersistence, journeyAdmission ve notificationOwner | [Kaynak kararları](../SHINKA_SOURCE_OF_TRUTH.md), [içerik](../SHINKA_CONTENT_MODEL.md) | H09-001/006, NA03–05, NT12, yeni NA154B ve NA154C. İki istemci, önceki çiftler, 12 kesinti, yanıt kaybı, sahip/Terms/onam/silme/profil değişimi ve yeniden okuma. |
| patternCalculation, patternService, calendarState ve bildirim politikası | [Mimari](../SHINKA_TECHNICAL_ARCHITECTURE.md), [UX](../SHINKA_UI_UX_STANDARDS.md) | PT10/14/19–23, CP01, NT, NC, NP, NM regresyonları. Türevler doğru biçimde doğrulanır. Salt sorgu DB'ye yazmaz. |
| nativeReadiness, nativeReadinessContract ve geçiş araçları | [Base44 geçişi](../SHINKA_BASE44_CONTINUATION.md), [geliştirme kuralları](../SHINKA_DEVELOPMENT_RULES.md), [kod standartları](../SHINKA_CODE_STANDARDS.md) | H04-019, H08-005, H09-004, H12-031. Beş şema gözlemi ve native-continuation/4. Sentetik hazırlık hosted kabul sağlamaz. |

Onboarding, Terms, Calendar ve silme sınırlarında önceki regresyonlar da çalıştırıldı. A04/P36 yarım profil ve eşzamanlı Bitir, TA10/14 ve NA36 hukuki kabul ile geri çekme, NA08/11 ve RC02 ekleme, taşıma, silme ve kayıp yanıt, PR03/06/07/11 ile AT09 kesilen temizlik ve kimlik kaldırma, SS01/14/16 ve PR21 ise HTTP 401/403 ile doğrulanamamış, bozuk veya geçici yanıt ayrımını koruyor. Bu HTTP durumları yerel test servis ve taşıma sınırlarında üretildi.

TR/EN geri çekme ekranı ve H11-001 üç fiziksel silme kapsamını adlandırır. PR02 bu üç tabloyu bağımsız bir beklenen listeyle ve gerçek delete çağrılarıyla karşılaştırır. Tahmin ve döngü evreleri girdileri kaldırıldığında gösterilmez. Kullanılmayan WITHDRAW_SHEET metin kopyası kaldırıldı.

**İlk koşulardaki olumsuz sonuçlar** korunarak değerlendirildi. Eski çift sorgu sayıları, silinen tanımların fixture bağımlılıkları ve yeni profil iznine kapalı sentetik yazıcılar native giriş, metadata/ID, Pattern, profil, gizlilik, yönetim ve bildirim gruplarında hataya yol açtı. Pattern yanıtı fiziksel kayıt doğrulayıcısından çıktı sözleşmesine taşındı. Sahte SDK ve ölçüm düzenekleri güncel üretim yolu ve izin verilen dar yazımla eşlendi. Başlangıç ve Calendar ölçümlerinde eski tabanlara ait kurallar ayrı tutuldu. Pattern tekrar ölçümü gerçek okuma ve görünürlük kodunu çalıştırıyor. İlk prototip beklentisi eski 8 entity okumasını dayatıyordu. Güncel 7 entity + 1 auth ile deneysel tek okuma ayrı raporlanıyor.

Tam WebKit denemesinde Calendar 430 px, bağımsız tekrarda Pattern 320 px için `ResizeObserver` döngüsü sayfa hatası üretti. Bu nedenle `ProductNavigation.jsx` içinde dar kapsamlı bir yerleşim düzeltmesi yapıldı. İlk yerleşim eşzamanlı kaldı. Gözlemci kaynaklı ölçü yazımı sonraki karede birleştiriliyor ve kaldırma sırasında iptal ediliyor. Sayfa hatası kontrolü değişmedi. Odaklı WebKit tekrarında `pageErrors=[]` görüldü.

İlk 180 geçiş denemesi geçti. Sonraki koşuda 5 örneğin 2'si `RETAINED_LISTENER_OR_DOCUMENT_GROWTH` ile başarısız oldu. Aynı testin tek başına tekrarı 276 → 277 → 276 ile geçti. Yalnız bu tekrar kapanış gerekçesi sayılmadı. Ayrı Chromium tanılamasında yeni bir veri okuması gerekmeyen Home dönüşlerinde önceki rota animasyonunun ikinci `finish` dinleyicisi görüldü. `RouteMotion.jsx` temizliği artık durdurduğu denetleyicinin referansını da bırakır. Hareket süresi, ölçüm penceresi ve sıfır büyüme şartı değişmedi. Son 180 geçişte okuma yapılan ve yapılmayan dönüşler aynı dinleyici sayısında kaldı. Ek olarak, tanılama için CPU kısıtlaması olmadan tekrarlanan üç adet 36 geçişlik grupta düzeltme öncesi 276 → 277 → 276, sonrasında 276 → 276 → 276 gözlendi. Bu kısa tanı dizisi standart performans kapısına eklenmedi.

### Yerel kontroller

| Kontrol | Sonuç ve sınır |
|---|---|
| Temiz kurulum ve bağımlılıklar | npm 11.21.3 ile npm ci, ls --depth=0, ls --all, verifyReleaseAge, npm audit --json ve security:deps PASS. Bilinen açık 0. |
| Kalite | Lint, typecheck, build, health:repo ve recordBuild --check PASS. Vite büyük parça, etkisiz dinamik import ve eklenti zamanlaması uyarıları devam ediyor. |
| Backend | verifyNativeEntries, verifySessionStability 9/9, verifyAdmissionReuse 15/15, verifyCalendarGrantRegressions, measureCoreData, measureTestDeletion, measureDailyReferences ve measureNotifications PASS. Simüle HTTP durumları ile gerçek kullanıcı yetkisi birbirinden ayrıldı. |
| SDK | verifyGeoNamesQuotaSdk 12/12 ve SDK02 üç sürümde PASS. Calendar kota ve onamı, Cycle 11 senaryo PASS. 0.8.54 loopback Calendar açılış 15 okuma, ilk izin 103 okuma + 5 yazma, yarım izin devamı 95 okuma + 3 yazma. |
| Geçiş | verifyDailyCompatibilityStage PASS. Tekrarlı ve değişmiş envanter, hatalı sayaç, koşul çatışması ve kayıp yanıt testleri sentetik. Üretilen iki dizinde 31 ve 25 dosya doğrulandı. Gerçek veri taşıma veya fiziksel kaldırma yapılmadı. |
| Ölçüm altyapısı | Onboarding metrikleri 18/18, iki tarayıcıdaki opt-in/callback testi, deneysel kullanıcı durumu 10/10, measureStartupReads, measurePatternRefresh ve her iki yolculuk komutu PASS. Bu sonuç ölçümün çalıştığını gösterir. 90 hedefi açık. |
| Üretim boyutu | measureMaintenance PASS. İlk JS 485.615 bayt ve gzip 163.711, CSS 67.619 ve gzip 14.813. Sınırlar sırasıyla 500.000/165.000 ve 90.000/16.000. Gerçek saha p75 ve INP ölçülmedi. |
| Geçişler | measureTransitions PASS. 180 geçiş, 10 Calendar açılışı başına tam bir calendar.read, sıfır sayfa hatası. 15 kontrol noktasında bir belge, 659 düğüm ve 276 dinleyici. Harici Google Fonts isteği yerel düzenekte engellendi. |

### Nihai tarayıcı ve Health sonuçları

İki filtresiz `npm run test:foundation` yürütmesi ayrı çıktı dizinlerinde tamamlandı. Üretim kaynakları, sentetik oturumlar ve yerel SDK yanıtları kullanıldı. Son PR02 ve ekran metinleri her ikisinde de yer alıyor.

| Motor | Benzersiz test | FAIL | Sayfa hatası | Yerel Health PASS | BLOCKED | Health FAIL |
|---|---:|---:|---:|---:|---:|---:|
| Chromium | 962/962 | 0 | 0 | 149 | 13 | 0 |
| WebKit | 962/962 | 0 | 0 | 149 | 13 | 0 |

İki `case-audit.json` kaydındaki tüm test kimlikleri ve 162 etkin Health durumunun tamamı karşılaştırıldı. 193 kaydın kimlikleri tekil. 32 kapsama bağlantısı, dört yeni testin doğru case'e bağlı olması ve PR02'nin H11-001 içinde yürütülmesi doğrulandı. Belgelerdeki 99 iş alanı, tip ve zorunlulukları kaynakla karşılaştırıldı. Sözlük dışındaki özel profil alanı ayrıca sınanıyor.

BLOCKED kalanlar `H04-019`, `H05-001`–`H05-009`, `H08-005`, `H09-004` ve `H12-031`. Gerçek şema, içerik, Ay ve native çalışma kanıtları yerel simülasyonla kapatılmadı. [Sayımlar ve olumsuz geçiş örnekleri](SHINKA_DB_MEASUREMENTS_154.json) aynı teslimde yer alıyor. Önceki teslim raporları ve geçmiş olumsuz kayıtlar değiştirilmedi.

**Teslim sınırı** · Kod ve hazırlanan geçiş Test dalı içindir. Etkin ortamın 154 modeline geçtiği, kalıcı imha yapıldığı veya kullanıcı girişi, hosted eşzamanlılık ve fiziksel cihaz kabulünün tamamlandığı söylenemez.
