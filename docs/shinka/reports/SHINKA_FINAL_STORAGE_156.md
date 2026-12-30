# Shinka · Nihai şema ve eski kod temizliği

**Paket:** Buildmarker-156 / HC-150.0 · 30 Aralık 2026  
**Ortam:** Shinka, Base44 Production verisi; editör Main. Test veya Preview bir veritabanı izolasyonu olarak kullanılmadı. [Güncel geçiş sınırı](../SHINKA_BASE44_CONTINUATION.md#current-handoff)

## Yayın ve GitHub

Son doğrulanmış web yayını Buildmarker-153. Platformun son yayın zamanı 30 Aralık 2026 14:25:59 UTC ve yayımlanmamış editör değişiklikleri görünüyor. 156 kaynakta, 14 işlevle birlikte hazırlanmış; canlıya çıkmış olarak kaydedilmedi. `Verims-lab/Shinka` bağlantısı aktif ve yazma yetkili. Değişiklikler bağlı Main çalışma alanına kaydedildi; uzak commit kimliği ve yeni yayın bu oturumda bağımsız doğrulanmadı. **Publish**, editörün üst çubuğunda uygulama sahibinin yapabildiği adımdır. Yayın dışından tüm eski çağrıların durdurulup boşaltıldığını doğrulayan bir platform komutu bulunamadı. Geçiş sırasında yeni bir ürün yazıcısı, zamanlayıcı veya geçici işlev devreye alınmadı. Bu görev kapsamında ortak veri üzerinde iki farklı sürümden ürün yazması başlatılmadı; bunun dışındaki trafik gözlenmedi.

## Nihai tablo/alan envanteri

25 tanım: kaynak ve Base44 liste sonuçları aynı isim envanterini gösteriyor; 24 özel tanımda doğrudan dört işlem kapalı. Native User bunun dışındadır. Kısıt otoritesi `OwnerRestriction`; önceki iki koleksiyona düşüş/çift okuma yok.

| Grup | Tanımlar |
|---|---|
| Kimlik | User |
| Ürün (16) | AdminAuditLog, DataProtectionEvent, HealthDataDeletionJob, MessageCategoryLookup, MessageCategoryMapping, MessagePair, MoonPhaseLookup, NotificationDelivery, SystemErrorLog, UserCycleSettings, UserDailyMessage, UserHealthConsent, UserHealthConsentEvent, UserPeriodRecord, UserPreferences, UserProfile |
| Operasyon (8) | GeoNamesDailyQuota, InternalHealthRun, NotificationSchedule, OwnerRestriction, PrivacyRecoveryReceipt, UserCalendarAction, UserTermsAcceptance, WelcomeTermsIntent |

| Nesne | Sonuç |
|---|---|
| AdminTestOperation, UserPrivacyRequest, UserCyclePhaseDay, UserCyclePrediction, UserPatternSummary, CyclePhaseLookup | Altısı da güncel kaynakta ve Base44 şema listesinde yok. Ayrı okumalarda 404. Zaten erişilemez olduklarından kaldırma yeniden uygulanmadı; eski satır sayısı ve platformun fiziksel imhası doğrulanamadı. Panelde gizleme işlemi yapılmadı. |
| UserProfile.daily_claims | Şemada yok. Alan seçimi yapılmadan okunan iki üretim profilinde anahtar yok. Profilleri yeniden yazmaya veya silmeye gerek kalmadı. Bu sonuç arşiv veya yedeklere ilişkin değildir. |
| GeoNamesDailyQuota.quota_date, GeoNamesDailyQuota.count | Şemada zaten yoktu ama aktif sayaç satırında ikisi de vardı. Üretimde bir koşullu `$unset` çağrısı, bir etkilenen satır. Kimlik, scope, revision ve window_hour ile sınırlandı. İki bağımsız geri okumada iki anahtar da yok. Aynı sayaç ID’si, scope, revision, window_hour ve tüm kovalar aynı. Sayaç sıfırlanmadı; geçici şema kurulmadı. |
| UserProfile.daily_slots ve UserDailyMessage.slot_key | İkisi de korunuyor. Boş tahsis fiziksel olarak ayrı durumda kalır, normal DTO veya tamamlanma kanıtı değildir. Altı iş alanı tamamlanmadan günlük atanmış sayılmaz; başarılı dönüşüm aynı ID’yi tutar ve o satırdan anahtarı kaldırır. |

Hiçbir kullanıcı, profil, tercih, sağlık kaydı veya günlük atama silinmedi; nihai modele ulaşmak için görünür test kayıtlarını sıfırlamak gerekmedi. Geçişte not edilen iki profil ve üç günlük bir kabul önkoşulu değildir. Sariverim'in native admin erişimi, Google/Apple ayarları, mevcut yapılandırma ve secret’lar değişmedi. **6 kategori, 240 eşleme, 260 içerik çifti ve 112 Ay kaydı** için içerik temizlik öncesi ve sonrası aynı bulundu. Kullanıcı adına kabul veya onam oluşturulmadı. Gizlilik, yaş, Terms ve sahip sınırları kaldırılmadı.

## Kaldırılan kod

Onboarding ölçümünün iki runtime modülü, dört giriş bağlantısı, platform istemcisi koşulu, istek başlığı, URL parçası, tab depolaması, özellik logları, üç hazırlama/özetleme/tarayıcı aracı ve üç emekli Node test seti kaldırıldı. Gerekli üretim tanılama logları ayrı ve değişmedi. Yerel yolculuk ölçümü, SDK çağrılarını bağımsız sayaçla izliyor; hiçbir ölçüm secret’ı ya da istemci opt-in’i yok.

Dört eski geçiş/uyumluluk betiği ve yazabilen eski reset yardımcısı kaldırıldı. Eski reset kaydı ancak tek ortak otorite içinde salt okunur durum ve fail-closed engel olabilir; Onboarding ve günlük akışı onu ilerletemez. Eski reset onaylayıcısı, ilerleme metinleri ve test yazıcısı kaldırıldı. Güncel durum sözleşmesi `native-continuation/6` / `RETIRED_READ_ONLY`. Health’in 193 kayıt kimliği değişmedi; kaldırılan ölçüm kontrolleri katalog dışıydı. Emekli reset ilerlemesi yerine aynı ID’lerde erişim reddi ve sıfır yazma sınandı. Sayımlar, fiziksel temizlik kanıtı olarak kullanılmaz.

## Çalıştırılan kontroller

- **LOCAL / PASS:** 375 tarayıcı dışı test yürütmesi (Calendar 113 + geri okuma 11; günlük 34; onboarding 37; native 48, NA155A–E dahil; gizlilik 29; admin 16; Pattern 38; bildirim 25; şema 24). Ek 15 admission ve 9 oturum senaryosu geçti. Build, lint, tip denetimi, bağımlılık denetimi, Buildmarker kaydı, depo Health ve kaynak şeması kontrolü geçti.
- **SDK LOOPBACK / PASS:** Sabit backend SDK 0.8.54 önbelleğe alındı. Cycle Finish (11 senaryo), Calendar ilk onam/geri okuma CG06, SDK02–04, günlük geçmişi/çıplak tahsis ve GeoNames kota sınırı girişleri, içerik kanıtı ve Foundation’ın tarayıcı öncesi denetimleri çalıştı. Bunlar canlı yazma ispatı değildir.
- **BROWSER / BLOCKED:** Chromium ve WebKit Foundation çalıştırıcıları tarayıcı başlatma adımında gerekli Playwright uygulama dosyalarını bulamadı; bu çalışma alanında desteklenen yükleme adımı tamamlanamadı. Tarayıcı sonuçları, fiziksel cihaz ve tam Health için PASS yok.
- **HOSTED FUNCTION CHECK / SINIRLI:** `applicationSession` 200 ve güncel native admin rolü, `termsAcceptance policy` 200/READY, hesap gizliliği 200/IDLE ve admin korumalı. Aynı oturumda Onboarding hydrate, mevcut günlük, Calendar okuma ve Health readiness 403/TERMS_REQUIRED. Calendar’ın tanısında bu ret 4 okuma, 0 yazma. Olumlu canlı senaryolar, normal kullanıcı OAuth, Calendar ekle/taşı/sil, canlı aynı-ID kesinti ve yayımlanmış `/6` doğrulaması NOT_RUN. Kabul gerektiren ekran adımı sahibine aittir.

## Son okuma/yazma ölçümleri

Birleşik yerel senaryo sabit 60 saniyede; sağlayıcı trafiği ve gerçek üretim hız sınırı ölçülmedi.

| Akış | list/filter/count | Tam ID okuma | Auth okuma | Yazma |
|---|---:|---:|---:|---:|
| Onboarding | 50 | 9 | 14 | 5 |
| İlk Shinka | 28 | 7 | 6 | 3 |
| Calendar açılışı ve ilk sağlık onamlı kayıt | 90 | 14 | 14 | 5 |
| **Toplam** | **168** | **30** | **34** | **13** |

245 toplam SDK çağrısı; 90 çağrılık iç hedefin 78 üzerinde. Calendar kaydı tek başına 79 kota okuması ve 5 yazma. Kesintili ilk günlük: bağlama denemesi 2 yazma, salt okunur durum 0, aynı ID’ye toparlanma 1, doğrulama 0; sonuç 1 fiziksel/1 atanmış kayıt. Yeniden açılışta da aynı sonuç. Sonraki salt okunur hydrate/Home/Calendar/Pattern temaları/Ay/Profil/gizlilik sırasıyla 5/9/22/11/9/11/3 kota okuması ve her birinde sıfır yazma. Üretim veri temizliği ayrı: bir koşullu sayaç yazması, iki bağımsız geri okuma.
