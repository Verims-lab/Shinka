# Shinka · Mimari, performans ve çoklu oturumlar

**Buildmarker-158 / HC-152.0 · 30 Aralık 2026 · Test**

Birleşik yolculukta 12 işlev çağrısı ve 13 yazma korunurken fiziksel SDK çağrıları 245’ten 229’a, modellenen kota okumaları 168’den 153’e düştü. **60 saniyede 90 okuma hedefi hâlâ 63 okuma uzakta.** İlk onamlı Calendar kaydında 16 fiziksel okuma kaldırıldı. İki bağımsız çalışanın aynı dönem için çakıştığı deneyde normal kullanıcı tekrar düzenleme yapabildi. Bunun bedeli yalnızca kesilmiş bir düzenleme veya silmeyi dönem yazısından önce devralırken bir ek koşullu yazma. 158’in canlı kabulü yapılmadı.

## Kaynak ve yayımlanmış sistem

- `Verims-lab/Shinka`, başlangıçta yerel ve uzak Test `6ff379d8f17a1dc4f0fefca03e87c27e85e1943a` (155 / 149.0). İlk fetch ile main `805ce6ca48068e529927739f7b0e0466a98fc365` (157 / 151.0). Test beş commit gerideydi. `git merge --ff-only origin/main` ile PR 140, geçiş belgeleri, 156 temizliği ve iki Health düzeltmesi alındı. İncelenen aralık `6ff379d..805ce6c`, performans referansı son nokta. Yerel özgün commit veya kirli dosya yoktu. Raporlar korundu. Paket geçici bir Git kopyasında sınandı. AGENTS.md değişmedi.
- Mevcut oturumda Published `/internal/health` ekranındaki **157 / HC-151.0 FULL** raporu 17:32:45.894–17:32:49.660 UTC arasında 3,766 saniyede **162 PASS, 0 FAIL, 0 BLOCKED, 0 NOT_RUN** gösterdi. H07-006 geçti. Kullanıcı da yayını ve sonucu doğruladı. 156’daki 148/1/13 sonucu tarihsel. Son raporda erişim engeli tekrarlanmadı. Ham sunucu günlükleri olmadan sıfır ara 429 sonucu çıkarılamaz.
- Salt okunur tek yeni Health ekranı açılışında görünür katalog 151.0 idi. Otomasyon dahil yaklaşık 2,27 s yalnızca kabuk gözlemidir. Yeni tarama, rapor kaydı, kullanıcı akışı için hosted yazma, yük üretimi veya hesap temizliği yapılmadı. Açılan iki geçici sekme kapatıldı. Yönetici oturumu korundu.
- Base44 Data görünümünde 24 özel ad, kod ağacında User dahil 25 JSONC görüldü. `OwnerRestriction` çeşitleri, `UserDailyMessage.slot_key`, `dailyClaim.js` içindeki `daily_slots` bağı, Health sürümü ve paylaşılan okuma zinciri örneklendi. Editördeki sanallaştırılmış profil şemasının altı bütünüyle okunamadı. Bu örneklem ve yayımlanmış davranış kontrolü, backend dosyalarının bire bir hash eşitliğini veya bağımsız canlı şema dışa aktarımını kanıtlamaz. Dal, Preview ve Published etiketi veri izolasyonu sağlamaz.
- `src/foundation/health/context.js` aynı koşuda kaynak kümesi başına tek Promise tutar. `healthEvidenceService.js` → `internalHealth` / `readEvidence` → `base44/shared/healthEvidenceRead.js` gerçek çağrı yoludur. Native hazırlık, sayımlar, kaynak/ilişki, Ay ve dosya kanıtlarının tüketicileri sonucu veya hatayı paylaşır. Veritabanı istekleri sırayla yapılır. Başarılı kardeş kaynaklar yeniden çalıştırılmaz. Doğrulanmış 429 ve yeterli kalan bütçede tek tekrar sınırı korunur. Yeni koşu taze yetki alır. Ayrı yönetici probu H04-006 için gereklidir.
- 158’de istemci işareti, katalog, backend Health sabiti, onaylı içerik sözleşmesi, son beş paket ve üretilen doküman başlıkları eşleşir. Calendar yanıtı `calendar-readback/158` taşır. `native-continuation/6` ve `RETIRED_READ_ONLY` korunur. [156 depolama kanıtı](SHINKA_FINAL_STORAGE_156.md) ve [157 Health kanıtı](SHINKA_HEALTH_READS_157.md) değişmedi.

## Hangi veriye neden ihtiyaç var

[Alan sözlüğü](../SHINKA_DATA_MODEL.md) 16 ürün tanımındaki 99 alanın ad, tür ve zorunluluk kaynağıdır. Sekiz özel operasyon tanımı ve native User ayrıca sayılır. Aşağıdaki sayılar belirtilen tek işlem için fiziksel temaslardır. Bir gruptaki tüketiciler aynı sorguyu paylaşabildiğinden satırlar toplanmaz.

| Kayıt | Yetki, kullanım ve maliyet kararı |
|---|---|
| User, UserTermsAcceptance, WelcomeTermsIntent | Native rol ve oturum, güncel sözleşme ve OAuth öncesi iki beyan farklı kanıtlardır. Normal oturumda 1 auth, 1 User get, 1 Terms ve 1 kısıt okuması. Tek kullanımlık niyet yalnız hazırlama ve tamamlama sırasında yazılır. |
| OwnerRestriction, PrivacyRecoveryReceipt | Hedef ve sahip varyantları ayrı doğrulanır. Güncel engeller tek sahip sorgusunda okunur. Eski geri çekme geçmişi sadece gerekli sürüm/kurtarma işlemlerinde kullanılır. Silme sonrası makbuz normal açılışta okunmaz. |
| UserProfile, UserPreferences | Yönlendirme, erginlik, profil ve tercihlerin farklı düzenleme sürümleri vardır. Hazır hesabın hydrate aşamasında birer sorgu. Pattern yalnız kimlik ve etkinlik, Profil düzenlenebilir alanlarla zamanları alır. Özel tahsis anahtarları ekrana taşınmaz. |
| UserDailyMessage | Aynı gün kalıcı içerik kimliği. İlk atamada bir nötr tahsis, bir profil bağı ve bir koşullu doldurma yazılır. Normal dönüşte hiçbiri yazılmaz. Bu üç adımın birleştirilmesi yarım kalan iki satırı transaction olmadan güvenli hale getirmez. |
| MessageCategoryLookup, MessageCategoryMapping, MessagePair, MoonPhaseLookup | İlk içerik seçiminde dördü birer kez okunur. Kazanılmış metin çift kimliğiyle çözülür. Pattern temaları sınırlı günlük geçmişinden ve kategorilerden, Ay görünümü istenen aralıktan gelir. Referans ve Ay kayıtları değiştirilmedi. |
| UserHealthConsent, UserHealthConsentEvent, HealthDataDeletionJob, DataProtectionEvent | Mevcut izin, tarihsel kanıt, devam eden silme ve hukuki kayıt farklıdır. İlk Calendar izninde izin ve olay için birer yazma. Açık silme kontrolü korunur. Koruma olayı normal ekranda yazılmaz. |
| UserPeriodRecord, UserCycleSettings, UserCalendarAction | Gerçek başlangıç ve isteğe bağlı ayarlar tahmin kaynağıdır. Bir normal değişiklik bir makbuz, bir dönem yazısı ve bir sonuç güncellemesidir. Başlangıç ve sonuç revizyonu kayıp yanıtı ayırt eder. Açılışta bekleyenler okunur. Geçmişin tamamı taranmaz. |
| NotificationSchedule, NotificationDelivery | Planlama ve gönderim kanıtı ayrı kalır. Ekran ziyaretinde sıfır gönderim. Zamanlayıcı, tekrar önleme ve belirsiz sağlayıcı yanıtı kontrolleri korunur. |
| GeoNamesDailyQuota | Gerçek kredi penceresi `scope/revision/window_hour/buckets` ile korunur. Bu yolculukta sağlayıcı çağrısı veya sayaç yazısı yok. |
| AdminAuditLog, SystemErrorLog, InternalHealthRun | Yönetici denetimi, sınırlı hata bilgisi ve koşu geçmişi ayrı tutulur. Olağan başarılı ürün ziyaretinde sıfır yazma. Sağlık raporu iptalden sonra kendiliğinden kaydedilemez. |

**158’in tek şema farkı** mevcut özel `UserCalendarAction` üzerindeki isteğe bağlı boolean `recovery_started` alanıdır. Ürün alanı, yeni tablo, kilit servisi, sürekli zamanlayıcı, kimlik aktarımı veya veri doldurma işi eklenmedi. 24 özel tanımda doğrudan dört CRUD işlemi kapalı. 14 işlev girişi korundu.

156’da kaldırılmış `AdminTestOperation`, `UserPrivacyRequest`, `UserCyclePhaseDay`, `UserCyclePrediction`, `UserPatternSummary` ve `CyclePhaseLookup` geri gelmedi. `UserProfile.daily_claims` ile `GeoNamesDailyQuota.quota_date/count` emekli. Güncel şema listesi ve önceki aktif satır okuması, tüm fiziksel depoların veya yedeklerin silindiğini göstermez. Bu paket hiçbir tabloyu ya da alanı fiziksel olarak silmez.

## Değişiklik, yetki sınırı ve regresyon

| Kaynak | Davranış ve gerekçe | Belge ve doğrulama |
|---|---|---|
| `nativeClient.ts`, `termsAcceptance/entry.ts`, `journeyAdmission.js`, `userLifecycle.js` | Doğrulanmış tam kullanıcı kimliğinde doğrudan get. Terms sonrası yaşam döngüsü ve gizlilik birlikte. Sunucuda beklenen hesap uyuşmadan işlem yok. Her yeni istekte taze yetki. | [Güvenlik](../SHINKA_SECURITY_PRIVACY.md), H12-046, AR01–15, SS, MS05 |
| `onboardingCycleAccess.js`, `base44OnboardingAdapter.js` | Ortak kabul fonksiyonu, gereksiz reset seçeneğinin kaldırılması. Yeni izin ve olay, son dönem ve okuma sınırları art arda doğrulanır. Bekleyen her çağıran kendi doğrulamasını yapar. | [İş akışı](../SHINKA_BUSINESS_FLOW.md), H07-006, OF01/OF05, `measureCycleFinish.mjs` |
| `dailyClaim.js`, `nativeDailyPersistence.js`, `dailyMessageOperation.js` | Sağlık kullanımı sunucuda belirlenir. Aynı kabul içinde ikinci gizlilik sorgusu kalktı. Zamanlayıcı ve genel yazıcıların denetimi korundu. Geçerli açık saat diliminde mevcut günlük isabeti tercihi tekrar okumaz. | H09-006, NA03, NA155A–E, MS01–03/05, [mimari](../SHINKA_TECHNICAL_ARCHITECTURE.md) |
| `useDailyMessage.js`, `nativeDomainGuard.js`, `youRepository.js` | Gizli görünüm istek çıkarmaz. Aynı saniyedeki pasif olaylar paylaşılır. Gün veya bölge değişimi bu aralığa takılmaz. Taze kartta aynı gün metni güncellenebilir. Profil ve Pattern alanları daraltıldı. | [UX](../SHINKA_UI_UX_STANDARDS.md), H12-049, DU05/07, MS06/07, CM19, PT21 |
| `nativeCalendarClient.js`, `nativeCalendarPersistence.js`, `nativeCalendarGrant.js`, `base44CalendarReader.js` | Arada başka SDK işlemi olmayan onaylı yazılarda sıradaki ön denetim bir öncekinin son denetimini de yapar. Kimlik, politika, sahip, etkin profil, izin, silme ve niyet kanıtı bağımsız kalır. Tam makbuz ve akran kontrolü dönem yazısından önce yapılır. | H08-004, CG01/12/13/154, CW01/03, RC28/29/33, MS04/09/10 |
| `healthReadDiagnostics.js`, `scripts/testHarness/main.jsx`, Health tüketicileri | Üst katman 500 ile sardığında doğrulanmış 429 bilgisini ve bekleme ipucunu korur. Her 500 tekrar edilmez. Gerçek AuthProvider ile Health açılır. Dosya sahtesi içe aktarma yapılmadığını açıkça bildirir. Kayda teslim edilen ve iptalden sonra biten koşular ayrılır. | [Release Health](../SHINKA_RELEASE_HEALTH_CHECK.md), OU09, T61, M09, H16-007, HD20–22 |

**Sınırları nasıl uyguladık.** İstemcinin izin bayrağına güvenilmez. Başka isteğe rol, onam veya erişim sonucu aktarılmaz. Aynı işlem içinde kontrolün birleştirilebilmesi için sıradaki yazıcının taze kabulü gerekir. Yanıtı bilinmeyen yazı, zaman aşımı, kayıp teyit, farklı sahip veya farklı niyet başarı üretmez. Salt okunur durum sorguları kendiliğinden işlemi bitirmez. Teknik Retry, Check ve Continue düğmeleri geri getirilmedi.

[Base44 Entity Schemas](https://docs.base44.com/developers/backend/resources/entities/entity-schemas#concurrent-updates) tek düz `id` ve ek koşullarla `updateMany` sırasında koşulların yeniden sınanmasını belgeliyor. Bunu geniş filtre, `deleteMany` veya birden fazla satır için atomiklik olarak kullanmadık. Platform kayıtlar arası transaction, yerel UNIQUE kısıtı veya eşzamanlı upsert tekilliği sağlamıyor. Bu şemalar için kullanıcı tanımlı indeks garantisi doğrulanmadı. [Base44 SDK veri erişimi](https://docs.base44.com/developers/references/sdk/getting-started/work-with-data) liste/filtre alan seçimi ve anahtarlı upsert davranışını açıklıyor. Testler web SDK 0.8.75, backend 0.8.54 ve bildirim yolu 0.8.57 ile yerel aktarımı kontrol eder. Canlı yarış garantisi vermez.

## Kaldırılan kod

- Üretim modül grafiği, kaynak referansları, dinamik yükleme, yönetici/Health ve çalıştırıcılar incelendi. `src/components/ui/` içinde `card.jsx`, `image.jsx`, `image-helpers.js`, `responsive-image.jsx`, `use-responsive-image.jsx` ile `src/hooks/use-size.jsx` ve `src/utils/index.ts` erişilemeyen zincirdi.
- `src/services/internal/artifactService.js` ve `entityProbeService.js` içindeki dört yinelenen çağrı kaldırıldı. Bağımsız prob korundu. `src/foundation/health/historyRecord.js` yerine doğrudan ortak geçmiş sözleşmesi kullanılıyor.
- `scripts/experiments/user-state/prototype.mjs` ve `prototype.test.mjs` yalnızca üretimde olmayan bellek modelini kanıtlıyordu. H12-903 dış kanıt gereksinimi duruyor. Toplam **11 dosya** silindi.
- `BASE44_LEGACY_SDK_IMPORTS` okuması kalktı. `SHINKA_ONBOARDING_METRICS`, eski reset yazıcıları ve emekli entity erişimleri statik regresyonla izleniyor. Yerel sayaçlar, kullanılan her iki görsel, tema CSS’i, platformun kimlik şablonları ve planlı bildirim yolu korundu.
- Kullanılmayan doğrudan `zod`, `nitro`, `baseline-browser-mapping` ve `eslint-plugin-react-refresh` kaldırıldı. Kilit dosyasındaki paket girdileri kök dahil 428 → 407. Yeni paket yok. Temiz kurulumda TypeScript’in ihtiyaç duyduğu `@types/punycode` korundu.

## Aynı koşullarda ölçüm

Yerel gerçek handler girişleri, sabit 20 Ekim 2026 12.00 UTC, Europe/Istanbul, değişmeyen sahte kayıtlar ve 60 saniyelik tek pencere kullanıldı. Kota sütunu testin list/filter/count modelidir. Doğrudan get, auth ve yazılar ayrıca sayılır. SDK toplamı bu dört sütunun toplamıdır. İşlev sayısı istemci sınırındadır ve SDK toplamına tekrar eklenmez. Veri boyutları serileştirilmiş UTF-8 JSON olup HTTP başlıkları, sıkıştırma ve TLS dahil değildir. Canlı kredi faturası veya kullanıcı hızı çıkarılamaz.

| Senaryo | İşlev | Kota 157→158 | get | auth | Yazma | SDK |
|---|---:|---:|---:|---:|---:|---:|
| Onboarding, sağlık verisi atlanır | 9 | 50→45 | 9→14 | 14 | 5 | 78 |
| First Shinka | 1 | 28 | 7 | 6 | 3 | 44 |
| Calendar ilk açılış, izin yok | 1 | 11 | 2 | 2 | 0 | 15 |
| İlk onamlı dönem kaydı | 1 | 79→69 | 12→9 | 12→9 | 5 | 108→92 |
| **Yukarıdaki toplam** | **12** | **168→153** | **30→32** | **34→31** | **13** | **245→229** |
| Ayrı yolculuk, döngü girilmiş ve Calendar hariç | 10 | 152→138 | 25→28 | 29→27 | 12 | 218→205 |
| Ayrı tek Bitir, izin + olay + ayarlar + dönem | 1 | 54→50 | 10→8 | 10→8 | 4 | 78→70 |
| Kesinti, aşağı çekerek devam ve kontrol | 4 | 57→56 | 13 | 11 | 3 | 84→83 |
| Kesinti, yeniden giriş ve kontrol | 4 | 55→54 | 12 | 10 | 3 | 80→79 |

Beş User filtresi get’e geçti. Bu adımın çağrı kazancı sıfır. Onboarding’de SDK giriş + çıkış 17.126 → 17.386 bayt. Kalan 10 kota sorgusu ve üçer get/auth gerçekten kaldırıldı. Tüm yolculukta entity okumaları 198 → 185, `OwnerRestriction` 37 → 33, Terms 33 → 30, profil 26 → 25. SDK girişleri 33.496 → 31.269, çıkışları 93.835 → 92.797, işlev yanıtları 4.397 → 4.397 bayt. First Shinka’daki 80.964 bayt büyük ölçüde doğrulanmış içerik seçimi içindir. Onamlı ayrı yolda ilk günlük 53 → 48 kota okuması. 90 hedefine ulaşmak için saat, trafik penceresi veya bekleme süresi değiştirilmedi. İlk atamanın nötr satır maliyeti dahil.

| Hazır hesapta tek istek | Kota | get | auth | Yazma | SDK girdi + çıktı bayt | Yanıt bayt |
|---|---:|---:|---:|---:|---:|---:|
| Onboarding hydrate | 5 | 1 | 1 | 0 | 2.123 | 736 |
| Home today, kayıt var | 9 | 2 | 2 | 0 | 4.038 | 816 |
| Home existing, açık bölge | 9→8 | 2 | 2 | 0 | 4.038→3.716 | 816 |
| Calendar, etkin izin ve kayıt | 22 | 2 | 2 | 0 | 5.361 | 749 |
| Pattern tema | 11 | 0 | 2 | 0 | 4.601→3.677 | 538 |
| Pattern Ay | 9 | 0 | 2 | 0 | 3.281→2.357 | 238 |
| Profil | 11 | 0 | 2 | 0 | 3.770→3.914 | 629 |
| Gizlilik | 3 | 0 | 2 | 0 | 782 | 106 |

Her satır bir işlevdir. Bu açılışlar birleşik yolculuk dışında çalışır. Her istekte tablo içeriği değişmeden kalır. Profil için açık alan listesi isteği büyütüyor. Özel tahsis bilgisinin taşınmaması için bu maliyet korundu. Oturum ve hydrate API’leri farklı isteklerdir. İlkinde 3 kota + 1 auth yerine 2 kota + 1 get + 1 auth. İkincisinde 5 kota + 1 get + 1 auth. Arada sunucu izni önbelleğe alınmıyor.

### Gerçek SDK ile yerel HTTP

- CG06 ilk onamlı kaydın 103 → 87 fiziksel okumasını ve beş yazısını doğruladı. İlk açılış 15, tamamlanmış durum kontrolü 26 okumada kaldı. 158’de dönem yanıtı kaybolduğunda ilk çağrı 46 okuma ve 4 yazma, doğrulama 20 okuma ve sıfır yazma, tamamlama 43 okuma ve yalnızca bir makbuz yazısı yaptı.
- RC29 olağan ekleme ve taşıma 92 → 85, silme 93 → 85 fiziksel okuma. Her birinde üç yazma. Bekleyen durum kontrolü 20 okuma, sıfır yazma. Döneme henüz yazılmamış bir düzenlemeyi devralma 71 → 79 okuma ve 2 → 3 yazma. Ek yazı yalnızca aynı kayıt üstündeki devralma koşuludur. RC28 önce bu geçişi, sonra tek dönem yazısı ve tek sonuç yazısını ayrı ayrı zorunlu tutar. 23/79 okuma sınırları değişmedi. Kayıp yanıt sonrası zaten yazılmış dönem tekrar yazılmaz.
- RC33 sürekli 20 kardeş ekran okuması dahil bekleyen taşıma 351 → 314 fiziksel çağrı, beş başarılı yazı. Yeni dönem → taşıma → silme 515 → 445 fiziksel çağrı, dokuz başarılı yazı. İki ve üç zorunlu kota beklemesi değişmedi. Başlangıç oturumu ve hydrate içeren varyantta 297 → 296 ve 432 → 429 çağrı. Kota baskısı sürüyor. Bir ara sürümde 10/9 yazma kapısı kırıldı. Son sürümde ardışık doğrulamaları birleştirerek aynı kapıdan geçildi.

Tek Bitir için arka uç HTTP isteği başına 4 ms sentetik gecikmeyle, her turda kaynak sırasını değiştirerek beşer kez aynı senaryoyu çalıştırdık. İlk ayarlı kayıtta medyan süre 431,1 → 394,4 ms. 157 ölçümleri 408,1–454,7 ms, 158 ölçümleri 380,9–400,1 ms arasındadır. Bu ölçüm yerel döngüye aittir. Fiziksel telefon ve canlı p75/INP ölçülmedi.

### Ekranların hazır olma süresi

`measureTransitions.mjs` gerçek üretim derlemesi ve web SDK ile yerel Chromium’da beş örnek aldı. 390 × 844 görünüm, 4 kat CPU yavaşlatma, 200 ms sentetik API, 40 ms statik kaynak gecikmesi ve aynı engellenmiş harici yazı tipleri. Her sürüm için 50 açılış, 180 geçiş ve 25 dondurup açma. Tüm zamanlar medyan ms, önce 157 sonra 158. Ağ yanıtı sabit olduğundan laboratuvar backend sorgularının kısalmasını taklit etmez.

İçerik ölçütü giriş ekranı, günlük kimliği, Calendar ızgarası, Ay çizelgesi veya Profil onam alanının görünmesidir. Son yanıt sütunu bu işaret ile son izlenen API tamamlanmasının geç olanını alır. Calendar’ın yükleme durumundan çıktığı ayrıca beklenir. Bu sütun son içeriğin kullanıcı tarafından görüldüğü ana ilişkin bir alt sınırdır. İşlev sayısına ortak publicSettings dahil değildir. Statik aktarım ve sentetik yanıtlar bayttır.

| Ekran | Giriş | İçerik | Son yanıt dahil | İşlev | Statik aktarım | Yanıtlar |
|---|---|---:|---:|---:|---:|---:|
| Onboarding | Soğuk | 437→441 | 437→441 | 1 | 3962525→3962463 | 32 |
| Onboarding | Yenile | 344→343 | 344→343 | 1 | 3962525→3962463 | 32 |
| Home | Soğuk | 729→730 | 729→730 | 3 | 3906527→3906465 | 1447 |
| Home | Yenile | 711→710 | 711→710 | 3 | 3906527→3906465 | 1447 |
| Calendar | Soğuk | 567→577 | 796→800 | 3 | 3954459→3954397 | 1738 |
| Calendar | Yenile | 548→552 | 770→772 | 3 | 3954459→3954397 | 1738 |
| Pattern | Soğuk | 786→788 | 786→788 | 4 | 4037338→4037276 | 2129 |
| Pattern | Yenile | 770→771 | 770→771 | 4 | 4037338→4037276 | 2129 |
| Profil | Soğuk | 780 | 780 | 3 | 3945895→3945833 | 1550 |
| Profil | Yenile | 766→767 | 766→767 | 3 | 3945895→3945833 | 1550 |

Sekme dönüşünde korunmuş veri daha erken kullanılabilir. İkinci süre, o geçişteki isteklerin bitmesi ve iki kareyi de içerir. Sıfır çağrılı dönüşte yeni sunucu verisi alınmaz.

| Sekme | Dönüş sayısı | Kullanılabilir | İstekler bitince | Toplam çağrı | Donma sonrası ilk görünüm | İlk görünümde ek çağrı |
|---|---:|---:|---:|---:|---:|---:|
| Onboarding | — | — | — | — | 22 | 0 |
| Home | 45 | 47 | 247→248 | 25 | 20→21 | 0 |
| Calendar | 40 | 47 | 81 | 0 | 2 | 0 |
| Pattern | 40 | 47 | 81 | 0 | 21 | 0 |
| Profil | 40 | 262 | 296→297 | 40 | 21→23 | 0 |

| Paket | Ham bayt | Gzip bayt |
|---|---:|---:|
| Başlangıç JS | 485593→485673 | 163638→163661 |
| Tüm JS | 2298507→2300548 | 761762→762107 |
| CSS | 67592→67450 | 14805→14767 |

Başlangıç JS sınırı ham 500.000 ve gzip 165.000, CSS sınırı 90.000 ve 16.000 bayttır. Yönetici, Health, içerik içe aktarma ve Foundation testleri başlangıçta yok. Geç yüklenen dosyada ağ hatası ve tam yeniden yükleme deneyi ile döngü denetimi ayrı kapılardır. Vite Health katalog parçası için 500 kB üzerinde boyut ve bazı ortak modüller için etkisiz dinamik import uyarısı veriyor. Test derlemesinde canlı uygulama kimliği ve proxy tanımlı değildi.

**Zaman yorumu.** Soğuk Home 729 → 730 ms, son Calendar yanıtı dahil 796 → 800 ms. Beş örnekte tutarlı bir ekran hızlanması görülmedi. 180 geçişte iki kaynak da toplam 85 işlev çağrısı yaptı. Calendar ve Pattern 40’ar hazır dönüşte yeni çağrı yapmadı. Home 45 dönüşte 25 kez geçerli mesajı yeniden çözdü. Profil 40 dönüşün tamamında kişisel veri ve düzenleme sürümlerini taze okudu. Farklı cihazda değişmiş onam veya profilin eski halini tutmamak için bu okumalar korundu. Dondurma sonrası ilk görünümde ek çağrı sayısı sıfır. Bu sonuç uzun süre açık bırakılan gerçek telefonda arka plan tüketimini ölçmez. Ayrı Pattern saat testinde sıcak dönüşte sıfır, eşzamanlı olaylarda iki bölüm için iki çağrı ve kapanışta sıfır zamanlayıcı gözlendi.

Erişilemeyen modüllerin kaldırılması ilk yüklemede büyük bir bayt düşüşü sağlamadı. Başlangıç JS gzip boyutu 23 bayt arttı, CSS gzip 38 bayt azaldı. Fiziksel I/O kazancı backend’de ölçüldü.

## Çoklu istemci, kesinti ve sınırlar

MS sayıları paylaşılan sentetik tablolardaki filter / get / yazma girişimleridir. Auth, testte enjekte edilen içerik ve tarayıcı çağrıları bu sütuna dahil değildir. Sıfır satır değiştiren koşullu girişim de yazma sayılır. Fiziksel HTTP maliyeti ayrı tabloda ölçüldü.

| Senaryo | Kanıt ve toparlanma | Maliyet |
|---|---|---:|
| İki telefon bir saniye arayla, eski doldurma gecikiyor | MS01 ve NA155A aynı bağlanmış ID’ye döndü. Dört istekte bir fiziksel günlük, bir atama. Preview ve Published gibi iki istemci aynı satırları kullandı. | 63 / 14 / 4 |
| İki sekme yeniden yükleme ve arka plandan dönüş | MS01 birlikte existing ve today ile aynı ID ve sıfır yazma gördü. DU06/08, MS07 görünürlük ve odak yığılmasını denetler. | Yeniden açma çifti 17 / 4 / 0 |
| Hızlı Home → Calendar → Pattern ve kilit açma | MS07’de ilk yükleme bir çağrı. 500 ms içindeki kısa dönüşte sıfır ek çağrı. Elle yenileme bir çağrı. Gizli gün değişiminde sıfır, dönüşte bir. 1001 ms sonrası yeniden görünürlükte bir. Oturum sonrasında sıfır. | 4 Home çağrısı |
| Bağlama sonrası kesinti, yanıt geç geliyor | NA03, NA155A–E, DU155 ve DU08/09. Salt okuma eksik sonucu tamamlamaz. Sonraki yetkili açılış veya kullanıcı yenilemesi aynı bağlı ID’yi doldurur. İki toparlanma ölçümünde de tek fiziksel satır ve tek atanmış günlük. | Doldurma 22 kota, 5 get, 4 auth, 1 yazı |
| Yerel gece yarısı ve farklı bölge | MS02 İstanbul’da iki ayrı gün. UTC istemcisi önceki günü aynı ID ile okur ve yazmaz. | 60 / 14 / 6 |
| İki sahip ve ayrı depo | MS03 aynı depoda farklı iki sahibin iki ataması ve ayrı depoda bir atama. Çapraz görünürlük yok. | 52 / 12 / 6 ve 26 / 6 / 3 |
| Aynı çalışan üzerinde taşıma/taşıma ve taşıma/silme | MS04 aynı hedefte ikinci yazar iki filtreden sonra yazmadan reddedildi. Okuma açık kaldı. Eski revizyon reddedildi. Yeni revizyon ve yeni işlem kimliğiyle ikinci işlem tamamlandı. | Her seri 228 / 22 / 6 |
| İki ayrı çalışanın eşzamanlı makbuz oluşturması | MS09 iki farklı yerel kapsamı aynı kayıtlara bağladı. Modülün iki bağımsız örneğiyle aynı anda makbuz yazma deneyi de her iki işlem çifti için beşer kez tekrarlandı. Değişiklikten önce iki PENDING ve kilitli düzenleme vardı. Bu on denemenin her birinde bir APPLIED, bir CANCELLED, bir dönem değişikliği ve yazılabilir okuma vardı. İkisi de vazgeçerse yeni niyetle düzenleme doğrulanır. | MS09 son örnekte 158 / 16 / 5 |
| İlk isteğin devralmadan sonra geç dönmesi | MS10 devralma anında rakip görünür. İlk isteğin koşullu iptali sıfır satır değiştirir. Rakibin geri çekilmesi testte enjekte edilir. Tek dönem mutasyonu ve kalıcı APPLIED doğrulanır. | 129 / 14 / 5 |
| Bağlama ile doldurma arasında hesap, onam veya Terms değişimi | MS05 üçünde de işlem durdu, kişisel günlük atanmadı. Yalnızca tahsis ve bağ vardı. NA155E taze kabulü, HD22 ve OU09 eski hesap yanıtının atılmasını sınar. | Her biri 29 / 4 / 2 |
| Dil, tema ve profil farklı istemcilerde değişiyor | MS06 bağımsız profil düzenlemesini korudu. Eski tercih sürümü 409 döndü. Tekrar okuma güncel ad, dil ve temayı gösterdi. Diğer cihaz için anlık yayın iddiası yok. | 69 / 0 / 2 |

**Saklama sınırı.** Nötr tahsisten önce kesilmede tamamlanmış günlük yoktur. Tahsis cevabı kaybolursa sahipsiz nötr satır kalabilir. `daily_slots` son üç yerel tarih için mevcut kimliği bağlar. `slot_key` ve boş alan koşulu yalnızca bu kimlikte doldurmaya izin verir. Geçici kart başarı sayılmaz. Eski veri, bağlanmamış tahsis ve geçerli atama farklı sayılır. Bu model fiziksel olarak tüm sahipsiz kayıtların hiç oluşmayacağını garanti etmez.

**Calendar sınırı.** Aynı çalışan içindeki kısa kontrol yalnız uygulama, hesap ve hedefe bağlıdır. Başka kullanıcı veya normal okuma beklemez. Çakışmada yalnız gönderim öncesi sahibi kendi yeni makbuzunu tam niyet, PENDING, boş sonuç ve `recovery_started=false` koşullarıyla geri çekebilir. Devralma aynı satırdaki alanı true yapar. Bir kez devralınmış makbuzu ilk yazar geri çekemez. Eski işaretlenmemiş kayıt, kopmuş çalışan, belirsiz yazma veya uyuşmayan sonuç süreyle temizlenmez. İki çalışanın da geri çekilme öncesi düşmesi gibi çoklu kayıp durumlarında belirsizlik sürebilir. Bu koruma eşzamanlı eklemeler veya farklı dönemler için küresel tekillik sunmaz. Hosted yazma yarışı, gerçek çoklu telefon ve paylaşılan Preview/Published üzerinde mutasyon NOT_RUN.

## Health ve doğrulama

- H12’de `H12-049` yerel Akış Maliyeti ve Çoklu Oturum kontrolünü ekledik. MS01–MS10 yanında HD20–22, NA03, NA155A–E, CM19, PT21, OF01 ve OF05 ile ölçüm betiklerine bağlandı. `H12-045` emekli oldu. Bu ID artık bulunmayan bellek prototipine aitti. H12-903 dış platform kanıtı, H12-047 eski reset engeli, H04-006 bağımsız erişim kontrolü korunuyor.
- `H08-004` için ilk izin bütçesi, RC28 devralma kanıtı ve istemci eşzamanlılığı güncellendi. CG154 beş yazının hem önünü hem sonunu kesmeye devam eder. `H07-006` yedi yardımcı kontrol içerir. OF01 kayıtlı dil önceliğini, OF05 eski reset sırasında sıfır yazmayı kontrol eder. `H16-007` altında HD20–22 paylaşılan okuma, tekrar, iptal ve geç yanıt kapsamını korur.
- Katalog **17 suite ve 193 benzersiz kayıt** içeriyor. 178 güncel kaydın 162’si uygulama içi, 16’sı yalnız yerel. Kalan 15 dış kanıt gerektiriyor. `localRegressionRequirements` içinde 36 tekil bağlantı var. 16 yerel ve 20 tamamlayıcı kaydı uygulama içi sayıya eklemeyin. Tarihsel raporlardaki başarısız ve çalıştırılmamış sonuçlar değişmedi.
- Tam Foundation, Chromium **982/982** ve WebKit **982/982 PASS**, sıfır hata ve sıfır engellenmiş Foundation testi. Sayfa hatası yok. Her motorda 150 mobil deneyim ve 87 mobil yüzey örneği ile dört Health zamanlama senaryosu ayrıca çalıştı. Her iki `case-audit.json` aynı kimlik kümesini, Buildmarker-158 / HC-152.0 kaydını, 193 kaydı, 162 çalıştırılan ID’yi ve H07-006’nın yedi yardımcısını doğruladı. Yerel gereksinimlerde 448 test kimliği ve 50 betik yolu eşleşti. Alan sözlüğünün 16 şema ve 99 alanı ile yeni yerel bağlantılar kontrol edildi. Her iki sentetik raporda **149 PASS, 13 BLOCKED, 0 FAIL** görüldü. Yerel Health ekranı Chromium’da 3.731 ms ve WebKit’te 4.266 ms sürdü.
- Yerel sentetik Health oturumunda tek `internalHealth/readEvidence` isteği kasıtlı 503 döndürür. H04-019, H05-001–009, H08-005, H09-004 ve H12-031 **BLOCKED** kalır. Bu 13 önkoşulun hepsi için tek istek ve kanıt kaybının gizlenmediği doğrulanır. Canlı 157 raporu ve yerel 158 raporu farklı kanıt sınıflarıdır.
- Ayrı `verifyCalendarGrantRegressions.mjs` 10 grupta 375/375 geçti. `verifySessionStability.mjs` 9/9, `verifyAdmissionReuse.mjs` 15/15, `verifyGeoNamesQuotaSdk.mjs` 12/12, `measureCycleFinish.mjs` 11 senaryo geçti. CG06, RC29/RC33, uygulama trafiği dahil ardışık karşılaştırma, startup, Pattern, günlük referanslar, 3 bildirim senaryosu, çekirdek veri ve test silme ölçümleri geçti. Bunlar Foundation sayısına eklenmez. Gerçek sağlayıcı trafiği ve Deno hosted atomikliği NOT_RUN.
- npm 11.21.3, `npm ci`, iki `npm ls`, sürüm yaşı, lint, typecheck, üretim build, sürüm kaydı, Repo Health ve şema denetimleri geçti. `npm audit --json` ile geliştirme bağımlılıklarını içeren `security:deps` sıfır bilinen açık bildirdi. `verifySchemaExport.mjs --local` 25 tanımı doğruladı. Negatif kontrol 157 dizinini özellikle `SCHEMA_MISMATCH_UserCalendarAction.jsonc` ile reddetti. Bu karşılaştırma bağımsız hosted export olarak sayılmadı.
- Ara hatalar izlenebilir tutuldu. 157 yerel test kabuğunda eksik AuthProvider Health kökünü engelledi. T61, OU09 ve M09 güncel sözleşmeye bağlandı. İlk 30 saniyelik Home denemesi DU05, DU07 ve Profil dönüşünü bozdu. Deneme kaldırıldı ve orijinal beklentiler korundu. İlk iki çalışan deneyinde çift PENDING görüldü. Bir ara test yardımcı fonksiyonunun TypeScript bildirimi ve temiz kurulumda gereken tür bağımlılığı düzeltildi. Son hedefli 20/20 test iki motorda da geçti.

### Tekrar üretme

[README kalite komutları](../../../README.md#foundation-regression-no-base44-deployment-required) ile iki motor için ayrı `FOUNDATION_AUDIT_DIR` kullanın. Sabit karşılaştırma için 805ce6c ve 158 kaynaklarına aynı SDK paketlerini verin. Aşağıdaki komutlar yerel, izole birer kaynak ağacında çalışır. `CYCLE_SDK_ROOT` ve `CALENDAR_SDK_ROOT` açılmış 0.8.54 paketini, `OUT` çalışma ağacı dışındaki ayrı sonuç dizinini gösterir.

```sh
node scripts/measureOnboardingJourney.mjs --with-calendar --access-flows --trace-costs
ONBOARDING_JOURNEY_HEALTH=1 node scripts/measureOnboardingJourney.mjs
node scripts/measureOnboardingJourney.mjs --recover-daily
node scripts/measureOnboardingJourney.mjs --reopen-daily
node scripts/measureCycleFinish.mjs
CYCLE_DELAY_MS=4 node scripts/measureCycleFinish.mjs
node scripts/measureCalendarGrant.mjs
node scripts/measureCalendarQuota.mjs
node scripts/measureCalendarQuota.mjs --app-rolling-compare
node scripts/measureMaintenance.mjs "$OUT/production"
node scripts/measureTransitions.mjs "$OUT/transitions"
```

158 ölçüm betiğinde `ONBOARDING_JOURNEY_SOURCE` ile 157 kaynağı seçildiğinde ek Home today karşılaştırması da tekrar edilebilir. 157’nin değiştirilmeden çalışmış birleşik ölçümü aynı toplamı verdi.

<a id="yayin"></a>
## Yayın ve geri dönüş

1. Sahip Test değişikliğini main’e alır. Mevcut 157 sürümünü ve kaynak eşleşmesini kaydeder. Etkin uygulama ve veri alanını doğrular. Preview aynı veriye erişebileceği için eski ve yeni Calendar yazıcılarını birlikte çalıştırmaz.
2. Yalnız `UserCalendarAction.recovery_started` isteğe bağlı boolean alanını ekler. Varsayılan değer veya geriye dönük toplu yazma yoktur. 25 tanımın bağımsız tam dışa aktarımıyla `node scripts/verifySchemaExport.mjs "$independent_export"` çalıştırır. 24 özel tanımda doğrudan erişimin kapalı olduğunu denetler. Kullanıcılar, admin, ortak içerik, Ay, gerçek GeoNames kredileri ve mevcut makbuzlar korunur.
3. Eski Calendar çağrılarının bitmesini bekler. Yarım kalmış eski makbuzları salt okunur inceleyip belirsiz sonuçları otomatik silmez. Aynı kaynak sürümündeki 14 işlev girişini, ortak kodu ve istemciyi Base44’te eşler. Buildmarker, HC, `calendar-readback/158` ve `native-continuation/6` kimliklerini kontrol edip yayımlar.
4. Sahip giriş ve aktif Terms, Home tekrar açma, yeni gün ve aynı ID’ye dönüş, iki istemcili Calendar taşıma/silme, onam geri çekme ve Profil çakışmasını ayrılmış test hesabında kontrollü olarak doğrular. Gerçek onayları arayüzde verir. Ardından canlı Full Health ve Security Scan çalıştırır. Test trafiği ayrı kaydedilir. Fiziksel iOS/Android, hosted gecikme, kredi, eşzamanlı yazma ve okuma görünürlüğü bu aşamaya kadar NOT_RUN.
5. Geri dönüşte yeni yazıları durdurur, devam eden işlemlerin bitmesini ve açık 158 makbuzlarının uzlaştırılmasını bekler. Belirsiz işlemi korur. Eşlenmiş 157 frontend ve backend’i geri alır. İsteğe bağlı alanı saklar. Geçmişi, kullanıcı verisini, onamı veya kredi sayacını geri sarmaz. Yayından sonra silinecek ek tablo ya da alan yoktur.
