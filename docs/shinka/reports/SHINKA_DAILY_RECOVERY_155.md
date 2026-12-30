# Shinka günlük oluşturma ve DB geçişi

30 Aralık 2026 · Test · Buildmarker-155 · HC-149.0

## Base44 ön kontrolü

30 Aralık 2026 · **KISMİ GEÇİŞ, YAYIN ÖNCESİ BEKLEME**. [Devam sırası](../SHINKA_BASE44_CONTINUATION.md#current-handoff). Aşağıdaki ilk Test tesliminin tarihsel sonuçlarından ayrıdır. Uygulama kodu, şema, Health ve sürüm değiştirilmedi. Publish, Full Health ve Security Scan yapılmadı.

- **PLATFORM / LIVE_FRONTEND:** Shinka `6ad5190f4845d4e3af03b420`, Test Data kapalı, ortak Production. Son yayımlanan Git kaydı `e1316d4f2896b39848926159f8869ccb177eb4e7`, 14:25 UTC. Canlı giriş ekranı Buildmarker-153; o kaynağın HC-147.0 ve backend sözleşmesi `/3`. Çalışan backend'in sürüm yanıtı alınamadı. Main `a65ef71070a5a8b9ccb0457944cd61d5ac7966ea`, 155 kodu `6ff379d8f17a1dc4f0fefca03e87c27e85e1943a` ile src/base44/scripts farkı yok. 14 işlev; 155 / HC-149.0 önizleme hazır, yayımlanmamış.
- **HOSTED_SCHEMA:** başlangıç 25 → gözlem sonu 25, hedef 25 (24 özel + native User). 24 özel tanımda doğrudan oluşturma/okuma/güncelleme/silme kapalı. Şema listesi ve ana alanlar incelendi; sıradan kullanıcıyla negatif erişim deneyi veya bağımsız tam dışa aktarım karşılaştırması yapılmadı. 153 için 30 → 31 → 25, 154 için 25 → 25 → 25 yalnız referanstır. Bu hedefte genişletme tekrar uygulanmadı.
- **PRIVATE_BACKUP:** 24 görünür özel tablonun iki eşit, alan seçimsiz okuması ve beş native kimliğin ID/rol bağlantıları tek özel yedekte. Özel dosya adının başlangıcı `shinka-155-prepublish-20261230-`, geri okunan baytların SHA-256 değeri `bcb93d6bd3135a0664de4f417f3009ba92aee1c5678e9832fa91a7b3795dd420`. Tanımlar ve kurallar için korunan Git ağaçları: 155 `60cc1df52cb7ffaca7c5cc003ad94a23c4351404`, 153 `a1b25d26768ff942064c6daf4191457ed5c85433`. Erişilemeyen tablolar, dosya içerikleri ve kimlik doğrulama bilgileri yedekte yok. Önceki daraltmadan önceki durum veya tüm kimlikleri yerinde geri yükleme ispatı değil. Yedek URI'si, kişi verisi ve anahtar değerleri depoya yazılmadı.

| Nesne | 155 kaynak / Base44 tanım listesi | Production verisi ve işlem |
|---|---|---|
| AdminTestOperation | Yok / yok | 404, sayı ve fiziksel durum bilinmiyor. Eski admin engelleri doğrulanmadan geçiş kapanmaz. |
| UserPrivacyRequest | Yok / yok | 404, sayı ve fiziksel durum bilinmiyor. Eski istek ve makbuz bağları doğrulanmalı. |
| UserCyclePhaseDay | Yok / yok | 404, kalan bilinmiyor; silme yok. |
| UserCyclePrediction | Yok / yok | 404, kalan bilinmiyor; silme yok. |
| UserPatternSummary | Yok / yok | 404, kalan bilinmiyor; silme yok. |
| CyclePhaseLookup | Yok / yok | 404, kalan bilinmiyor; silme yok. |
| OwnerRestriction | Var / var | 0; PrivacyRecoveryReceipt 0. 155 ortak kaynağı hazır; yayındaki 153 eski iki kaynağı okuyor. |
| UserProfile.daily_claims | Yok / yok | 2 profilde 0 görünür anahtar, eski alan filtresi 400. Fiziksel yokluk doğrulanmadı. |
| GeoNamesDailyQuota.quota_date | Yok / yok | Tek sayaçta 1 anahtar kaldı; yayımdan önce dokunulmadı. |
| GeoNamesDailyQuota.count | Yok / yok | Aynı satırda 1 anahtar kaldı; yayımdan önce dokunulmadı. |
| UserProfile.daily_slots | Var / var | 2 profilde 0 bağ; tarihten bağ üretilmedi. |
| UserDailyMessage.slot_key | Var / var | 3 günlükte 0 boş tahsis, 0 anahtar. Alan korunuyor. |

**HOSTED_DATA:** 0 taşıma, 0 kayıt silme, 0 alan temizliği, 0 tanım değişikliği. Panelde ayrıca gizleme yapılmadı. Tanım listesinden düşme arayüzden gizleme veya fiziksel imha kanıtı değildir. 153 daraltması öncesi kaynakların bugün boş olduğu doğrulanamadı. Geçiş betiklerinin salt okuma koşulları enjekte edilen istemcide görünür kapsamda uygulandı, CLI dağıtımı yapılmadı. İki okumada `DAILY_CHECKED`: iki benzersiz profil, iki tercih ve iki kabul, üç benzersiz sahip/gün, altı iş alanı, yerel gün ve çift/kategori kimlikleri tutarlı. 6 kategori, 240 eşleme, 260 çift, 112 Ay kaydı, 2 Calendar makbuzu. `REVIEW_QUOTA_METADATA`: 1 geçerli sayaç, 2 eski anahtar. İki eski kota filtresi de 400; geniş koşulla değiştirme yok. Sayaç ID'si, revision, window_hour ve kovalar dahil gözlenen satır değişmedi. Altı kaynak için `EMPTY_SOURCES_RECONFIRMED` **alınmadı**.

**HOSTED_FUNCTION, yayımlanan sürüme sabitlenmemiş:** Sariverim'in mevcut admin oturumu ve native kimliği eşleşti. 2 normal kullanıcı kaydı giriş testi değildir. Gizlilik `read` ve `status` 200/IDLE, admin korumalı. Bu çağrılar ve reddedilen okumalar çevresinde karşılaştırılan 16 tabloda kalıcı fark yok. Bu oturumda güncel koşul kabulü yok: `nativeReadiness`, `hydrate`, `existing`, Calendar `read` 403/TERMS_REQUIRED. Kimse adına kabul verilmedi. Beş tablonun ayrıcalıklı okuması başarılı ancak `/5` ve `BOUND_DAILY_SLOT_CAS` çalışma kanıtı değil.

**LOCAL_SYNTHETIC / STATIC:** Geçiş paketi iki tabanda, 13 eski hak denemesi dahil geçti. Kesilmiş `resume` ve yeniden açılan `today` aynı ID ile 1 fiziksel / 1 atanmış kayıt, yazma dizisi 2/0/1/0. Boş tahsis tamamlanma veya mevcut Home sonucu sayılmadı. Calendar ve erişim senaryosu geçti. Pattern ve bildirim okuyucuları statik olarak sahip gerektiriyor. Bunlar canlı kabul değildir. **BEKLEYEN:** yazıcıların durması ve sürmekte olan isteklerin bitiş kanıtı, eski kaynakların platform envanteri ve kapsayıcı yedek, ayrı ortamda yazma kabulü, eşleşen sahip yayını, gerçek kullanıcı giriş/yeniden giriş ve olumlu akışlar, koşullu temizlik ve fiziksel doğrulama. Bildirim zamanlayıcısı açılmadı.

## Kapsam ve başlangıç

`Verims-lab/Shinka` üzerinde yerel Test ve origin/Test, `413bdb3eb9aa81aaa980c783d03f559798b1b17a` konumundaydı. Başlangıç sürümü Buildmarker-154 / HC-148.0 idi. Test, `origin/main` üzerindeki PR 139 ve bağımlılık kilidi güncellemesini iki commit ile fast-forward aldı. Uygulama tabanı `123676530fee463b78f4a90458206aa071d388b5`. Çalışma dalı kullanıcının açık talimatıyla Test. AGENTS.md, OwnerRestriction, türev tablo kaldırımları ve bağımlılık güvenliği korundu. Geçmiş raporlar yerinde.

Bu teslimin kapsamı günlük atamanın kesinti sonrası tamamlanması ve bunun geçişe etkisi. Genel denetim, canlı sorgu, şema eşitleme, veri işlemi ve yayın yapılmadı. [154 arşivi](SHINKA_DB_AUDIT_FIX_154.md) tarihsel kanıttır.

## Aynı kesinti, iki gerçek kod yolu

`dailyMessageOperation` ve `journeyBoundaries` üretim kodu üzerinde ayrı istemciler aynı sentetik SDK tablolarını kullandı. İlk `UserProfile.updateMany` sonucu uygulandıktan sonra bir sonraki I/O durduruldu. İlk istemci iki sürümde de `TEST_LIFECYCLE_UNAVAILABLE` aldı. Çağrı sırası ve satır sayıları aşağıdadır.

| Adım | 154 fiziksel / atanmış | 155 fiziksel / atanmış | Gözlem |
|---|---:|---:|---|
| İlk `today` kesildi | 0 / 0 | 1 / 0 | 154 profil tarihini tüketti. 155 profildeki bağ boş satırın kimliğini içeriyor. |
| Yeni istemci `existing` | 0 / 0 | 1 / 0 | İkisi de `NO_CURRENT_DAILY`, `persisted=false` ve sıfır yazma. |
| Yeni istemci `today` | 0 / 0 | 1 / 1 | 154 `DAILY_READBACK_CONFLICT` aldı. 155 yalnız bağlı satırı güncelledi, bağımsız okuma ile `ACTIVE_EXISTING_USER` döndü. |
| Son `existing` | 0 / 0 | 1 / 1 | 155 aynı kayıt kimliğini doğruladı. İki sürüm de yazmadı. |

154’te profil ve günlük farklı kayıtlardı. Profildeki salt tarih, henüz gönderilmeyen oluşturma ile geç dönen oluşturmayı ayıramıyordu. Tarihi silmek ikinci gönderime, korumak ise boş güne yol açabiliyordu.

## Kalıcı niyet ve sınırlar

[Base44 eşzamanlı güncelleme sözleşmesi](https://docs.base44.com/developers/backend/resources/entities/entity-schemas#concurrent-updates) tek mevcut kaydın düz `id` değeri ve ek koşullarıyla yapılan `updateMany` için yazma anında koşul kontrolü sağlıyor. Birden fazla kayıt arasında işlem veya doğal anahtar tekilliği yok. Eşzamanlı ilk `upsert` de mükerrer üretebilir. [SDK veri işlemlerinde](https://docs.base44.com/developers/references/sdk/getting-started/work-with-data) yeni satıra kullanıcı tarafından belirlenen idempotent bir kimlik atama garantisine dayanılmadı.

1. Uygun kullanıcı ve gün için önce mevcut günlük okunur. Atama gerekirse içerik, hesap ve izinler doğrulanır. Sistem yalnız `slot_key` taşıyan bir boş satır oluşturur. Anahtarın özetine profil, kullanıcı, gün ve rastgele sır girer. Satırda iş alanı, sağlık verisi veya kart metni yoktur. Platformun kendi kimlik ve zaman metaverileri bulunabilir.
2. Aktif tek profil, eski `daily_slots` değeriyle koşullu güncellenir. En yeni üç tarihte özgün satır kimliği, sır, gün, saat dilimi, seçim anı ve rastgele seçim değeri saklanır. Eski çalışan pencereyi geri alamaz. Yetki, sağlık girdisi veya hazır kart profilde tutulmaz. Yeni tablo ve kilit servisi yoktur.
3. Bağlandıktan sonra yeni oluşturma çağrısı yapılmaz. Güncel izin, hesap, sürüm, tarih ve gerekiyorsa sağlık onamı tekrar doğrulanır. Aynı fiziksel kimlik, eşleşen özet ve altı boş iş alanı tek koşullu güncellemede aranır. Altı geçerli alan birlikte atanır ve `slot_key` aynı istekte kaldırılır. Başka bir çalışan kazanmışsa sonraki güncelleme sıfır satır etkiler. Başarı için saklanan kaydın ve güncel içerik referansının bağımsız okunması ve erişimin yeniden doğrulanması gerekir.
4. Profil yazması sıfır dönerse ikinci bir profil okuması yapılır. Ulaşım katmanında tekrar iletilen yazma ilkinde zaten bağlamış olabilir. Yalnız başka kimliğin aynı güne bağlandığı kesinleşirse bu isteğin hâlâ boş ve yayımlanmamış tahsisi dar koşulla kaldırılabilir. Zaman aşımı, görünmeme ve tek başına sıfır sonucu temizleme izni vermez.
5. Geçmişteki adaylar korunur. `reconcileDailyRows` görünür kazananı seçer. Bunun geçmiş mükerrerleri fiziksel olarak yok ettiği veya canlı tekilliği kanıtladığı iddia edilmez.

**Fiziksel sınır.** Bağ kurulmadan önceki yanıt kaybı bir sahipsiz boş satır bırakabilir. İki ilk istemci de bağlama öncesinde boş satır ayırabilir. Başka bir bağ doğrulanmadıkça silme yoktur. Bir boş ve bir atanmış satırın bulunduğu deney aşağıda iki fiziksel satır olarak sayıldı. Boşlar sahip/gün geçmişine, bildirimlere, Pattern’a ve tamamlanma kanıtına girmez. Yaşa göre süpürme yapılmaz. Eski günleri pencereden çıkan boşlar için de otomatik silme garantisi yoktur.

**Yetki sınırı.** Aynı profil ve aynı gün için tek bağ ve tek boş-satır güncellemesi, aynı sürümdeki yetkili yazıcıları ve belgelenen tek satır davranışını varsayar. Son kontrol ile uzak yazmanın uygulanması arasındaki iptal, gün değişimi veya başka kayıttaki değişim atomik değildir. Gönderilmiş bir isteği geriye dönük iptal garantisi yoktur. Güncel erişim olmadan sonuç açıklanmaz. Eski sürümle eşzamanlı çalışma, mükerrer profil, yönetici müdahalesi ve hedefteki eksik alan/`null` eşleşmesi için ayrıca doğrulama gerekir.

## Kesinti ve kullanıcı akışı kanıtı

| Senaryo ve test | Fiziksel / atanmış | Sonraki eylem ve sonuç |
|---|---|---|
| NA155D, tahsis öncesi kesin hata | 0 / 0 → 1 / 1 | `existing` ve bağsız `resume` yazmadı. Yeni `today` tek kayıt oluşturdu. |
| NA155D, boş satırın yanıtı kayıp. NA154B, profil CAS öncesi kesinti | 1 / 0 → 2 / 1 | Eski boşta kullanıcı, tarih veya içerik yok. Yeni giriş bir günlük atadı. |
| NA154B ve NA155B, profil yanıtı kayıp veya doldurmadan kesilme | 1 / 0 → 1 / 1 | Yeniden açılışta `pendingDaily` var. `completionReady` hâlâ yanlış. Yetkili giriş aynı kimliği doldurdu. |
| NA154B, DM31 ve OF04, atama gönderildi ve yanıt kayıp | 1 / 1 → 1 / 1 | `existing` ve sonraki giriş aynı kaydı gördü. İkinci atama ve sağlık yazması yok. |
| NA155B, son bağımsız okuma başarısız | 1 / 1 → 1 / 1 | İlk çağrı başarılı sayılmadı. Yeni okuma ve hydrate kayıtla tamamlandı. Ek yazma sıfır. |
| NA155A, eski çalışanın gönderimi gecikti | 1 / 0 → 1 / 1 | İki istemci, tek kimlik, iki doldurma denemesi, bir etkili güncelleme. Aynı profil CAS tekrar iletilince de bağ silinmedi. |
| NA03 ve NT12, ilk bağ yarışı | İki boş tahsis → 1 / 1 | Profilde bir kazanan, doğrulanmış kaybeden için dar temizlik. NT12’nin önceki güne ait ek kaydı korundu. NA04 geçmiş çakışmaları ayrıca sakladı. |
| NA155C, gün ve saat dilimi değişti | Yeni gün 2 / 1, aynı gün 1 / 1 | Gün değişince önceki doldurma engellendi. Yeni gün ayrı bağ kullandı. Farklı dilimde aynı yerel tarih özgün an ve saat dilimini korudu. |
| NA154C ve NA155E, aktör, Terms, onam, profil veya silme durumu değişti | Engelde 1 / 0 | Önceki atama durdu. Yanlış hesap ve geçersiz Terms yazmadı. Yeniden yetkili onamsız seçim sağlık kayıtlarını okumadan 1 / 1 oldu. |
| DU155, DU11–16, OV09/12/15 | Bağlı 1 / 0 → 1 / 1, bağsız 0 / 0 → 1 / 1 | Yeniden giriş ve gerçek Home bileşeninin çekme hareketi doğrulandı. Pasif okumalar, geçici kart ve süre tek başına yazmayı veya tamamlanmayı başlatmadı. |

NA154B ayrıca hem bağ hem atama için iletim öncesi ve sonrası 429, 503 ve 504’ü sınar. Yalnız sunucunun açık yazma öncesi kanıtı sınırlı otomatik yeniden denemeye izin verir. Belirsiz sonuçta pasif `existing` salt okunur kalır. Yeniden açılışta sunucunun bekleyen bağı doğruladığı First Shinka aynı niyete girebilir. Bekleme ve daha uzun sunucu süresi dolduktan sonra kullanıcı Home’u çekerse `resume` yalnız bağlı güne yazabilir. Sunucu açıkça bağ olmadığını bildirmişse kullanıcı hareketi yeni `today` isteğine izin verir. Bu istek baştan yetkilendirilir ve aynı atomik profil koşuluna tabidir. Kalıcı hatadaki durdurma ve teknik düğmelerin kaldırılması korundu.

## Aynı koşullarda maliyet

[Makine tarafından okunabilir karşılaştırma](SHINKA_DAILY_MEASUREMENTS_155.json) üretim işlevlerini sentetik SDK ile, sabit saat ve aynı seçim değeriyle çağırır. Sağlık bilgisi verilmeden onboarding, ilk günlük ve Calendar’da ilk onam aynı 60 saniye içinde sayılır. Sağlayıcı trafiği yoktur. JSON boyutları ayrı izlemeli koşudan gelir. Kota `filter/list/count` toplamıdır. Fiziksel SDK sayısı kota, doğrudan `get`, kimlik ve yazmaların toplamıdır.

| Koşu | Kota | get | Kimlik | Yazma | SDK |
|---|---:|---:|---:|---:|---:|
| 154 birleşik | 165 | 29 | 33 | 12 | 239 |
| 155 birleşik | 168 | 30 | 34 | 13 | 245 |
| 154 ilk günlük | 25 | 6 | 5 | 2 | 38 |
| 155 ilk günlük | 28 | 7 | 6 | 3 | 44 |
| 155 bağ yanıtı kaybolana kadar | 18 | 4 | 3 | 2 | 27 |
| Bağımsız hydrate | 6 | 1 | 1 | 0 | 8 |
| Eksik sonuç gözlemi | 8 | 2 | 2 | 0 | 12 |
| Mevcut bağı tamamlayan `today` veya `resume` | 22 | 5 | 4 | 1 | 32 |
| Atamayı sonradan gözlem | 9 | 2 | 2 | 0 | 13 |

Normal ek maliyet bir boş tahsis ve yetki kontrolüyle **+3 kota, +6 SDK, +1 yazma**. Araç tahsis ile profil karşılaştırması arasındaki `UserDailyMessage.create`, `AUTH.me`, `User.get` ve üç filtreyi (Terms, OwnerRestriction, UserProfile) tek tek sayar. Bu altı çağrı dışındaki bölüm için önceki 165/239/12 sınırları korunur. Ham toplamlar yukarıdadır. Onboarding ve Calendar kota ölçümleri 50 ve 90 olarak kaldı. Yedi bağımsız dönüş akışı değişmedi. Birleşik 90 hedefi **78 okuma aşımıyla açık**.
İki olası devam yolu ayrı sentetik verilerle çalıştırıldı. Her iki yolda da kesinti öncesindeki iki yazma, kesinti sonrasında ise yalnız bir doldurma var. Aşağıdaki toplamlar sonradan yapılan ek kontrol okumasını ve uygulama kabuğunun ağ trafiğini içermez.

| İlk atamadan kullanıcıya başarı dönene kadar | Kesinti sonrası kota / SDK | Kesilen çağrı dahil kota / SDK / yazma | 155 sorunsuz ilk atamaya ek kota / SDK |
|---|---:|---:|---:|
| Yeniden açılış, `hydrate` ve `today` | 28 / 40 | 46 / 67 / 3 | +18 / +23 |
| Home, `existing` ve kullanıcı hareketiyle `resume` | 30 / 44 | 48 / 71 / 3 | +20 / +27 |

Ayrıca her deneyin sonunda bağımsız bir `existing` kontrolü yapıldı. 9 kota ve 13 SDK çağrısı ile aynı kimliği doğruladı, yazma yapmadı. Bu deneyler normal birleşik ölçüme eklenmez. Gerçek hizmet kotalarını veya cihaz süresini kanıtlamaz.

```sh
ONBOARDING_METRICS_FIXTURE=1 node scripts/measureOnboardingJourney.mjs --with-calendar --access-flows
ONBOARDING_METRICS_FIXTURE=1 node scripts/measureOnboardingJourney.mjs --with-calendar --access-flows --trace-costs
ONBOARDING_METRICS_FIXTURE=1 node scripts/measureOnboardingJourney.mjs --recover-daily
ONBOARDING_METRICS_FIXTURE=1 node scripts/measureOnboardingJourney.mjs --reopen-daily
node scripts/verifyDailyCompatibilityStage.mjs
```

İlk iki komutu ayrıca `ONBOARDING_JOURNEY_SOURCE` ile `413bdb3` kaynak ağacını göstererek çalıştır. Her iki ağaçta aynı kilitli kurulum kullanılmalı. Kesinti ve yeniden giriş komutları yalnız güncel kaynak içindir.

## Kod, belge ve Health bağlantıları

| Alan | Kod | Belge | Case ve kanıt |
|---|---|---|---|
| İki fiziksel durum, altı zorunlu iş alanı | `domainSchemas`, `domainValidation`, `dailyRecord`, JSONC tanımları | [Veri modeli](../SHINKA_DATA_MODEL.md) | H04-007, D22–24, SDK02, DH01–03 |
| Bağ ve doldurma, geçmiş kayıtlar | `dailyClaim`, `nativeDailyPersistence`, `dailyMessageOperation`, `notificationOwner` | [Mimari](../SHINKA_TECHNICAL_ARCHITECTURE.md), [içerik](../SHINKA_CONTENT_MODEL.md) | H09-001/006, H14-001, NA03–05, NA154B/C, NA155A–E, NT12 |
| Giriş ve Home | `onboardingOperations`, `Onboarding`, `firstFallbackSession`, `Home`, `useDailyMessage`, `dailyMessageService` | [Akış](../SHINKA_BUSINESS_FLOW.md), [UX](../SHINKA_UI_UX_STANDARDS.md) | H07-013, DU155, DU11–16, OV09/12/15, DM31–33 |
| Yetki, hesap, Terms ve onam | `journeyAdmission`, `nativeWriteChecks` | [Güvenlik](../SHINKA_SECURITY_PRIVACY.md) | H12-046, NA154C, NA155E, AR01–15 |
| Şema aktarımı ve sürüm | `prepareSchemaStage`, `dailyCutover155`, `storage154`, `verifySchemaExport`, `nativeReadiness` | [Tek geçiş kılavuzu](../SHINKA_BASE44_CONTINUATION.md), [Release Health](../SHINKA_RELEASE_HEALTH_CHECK.md) | H04-019, H08-005, H09-004, H12-031, `verifyDailyCompatibilityStage` |

Mevcut case’lerin beklentileri ve yerel regresyon bağlantıları güncellendi. Yeni case veya emeklilik yok. Altı yeni test kimliği NA155A–E ve DU155. Sürüm ve sayımlar iki tarayıcının kendi raporlarından denetlendi.

## Geçiş ve yayın durumu

153 tabanından genişletmede 31 tanım ve nihai aşamada 25 tanım var. Tam 154 tabanında ikisi de 25. Her iki yama çifti ayrı kaynak kopyalarına uygulanıp dosyalar bayt düzeyinde doğrulandı. Eski profil tarihlerinin 13 sentetik geçiş denemesinde kayıp yanıt, çakışma, eski okuma, yanlış eşleme, tutarsız tarih ve tekrar çalıştırma kapsandı. Eski izinlerin karşılığı olmayan kayıtlar canlıda otomatik serbest bırakılamaz. Bu eski sürüme özgü geçiş engelidir. Yeni bağların günlük toparlanması operatör temizliği gerektirmez.

[Geçiş kılavuzu](../SHINKA_BASE44_CONTINUATION.md) tek işlem sırasıdır. Kaynağı kanıtla, eski yazıcıları durdur, yedeği doğrula, ayrı ortamda koşullu güncellemeyi sına, genişlet, bağımsız kontrolleri çalıştır, eşleşen kodu yayımla, ardından izinli alanları ve boş eski tanımları kaldır. Şema görünürlüğü ile fiziksel yokluğu bağımsız doğrula. [Base44 tam eşitleme açıklamasına](https://docs.base44.com/developers/references/cli/commands/entities-push) göre şema kaldırılması saklanan veriyi kendiliğinden silmez.

## Kalite ve kanıt sınırı

| Yerel kontrol | Sonuç |
|---|---|
| Sürüm ve depo | npm 11.21.3, `verifyReleaseAge`, `npm ci`, `npm ls --depth=0`, `npm ls --all`, `recordBuild --check`, lint, typecheck, üretim build ve Repo Health geçti. |
| Bağımlılıklar | `npm audit --json` ve geliştirme bağımlılıklarını da içeren `security:deps` geçti. Bildirilen açık sayısı 0. |
| Backend ve SDK | SDK02 istekleri 0.8.54, 0.8.57 ve 0.8.75 ile yerel sunucuda geçti. DH01–03, yerel TypeScript girişleri, GeoNames kotası, 15 admission ve 9 oturum kontrolü geçti. Deno üzerinde barındırılan SDK’yı kanıtlamaz. |
| Ek regresyon | Onboarding ölçümleri 18/18, izole prototip 10/10. Calendar 113, okuma 11, günlük 34 ve onboarding 37 kontrolü geçti. Normal ve sağlık bilgili yolculuklar, Cycle Finish, Calendar grant, başlangıç okuması, çekirdek veri, test silme, Pattern yenilemesi, bildirim, günlük referans ve tarayıcı ölçüm kontrolleri geçti. |
| Üretim boyutu ve yerel geçişler | İlk JS 485.999 bayt, gzip 163.814. CSS 67.619 bayt, gzip 14.813. Boyut kapıları geçti. 15 örnekte 659 DOM düğümü ve 276 dinleyici sabit, sayfa hatası 0. Gerçek kullanıcı p75 ve INP ölçülmedi. |
| Şema araçları | İki kaynaktan dört aşama, kaynak başına yama uygulama, değişmemiş depo, eksik/fazla tanım, eski alan ve temizlik sonrası yeniden okuma kontrolleri geçti. Canlı çağrı 0. |

İlk koşular, bazı testlerin hâlâ tek çağrıda atama beklediğini, eski SDK test düzeneklerinin koşullu yazıcıyı kullanmadığını ve iki yetki kontrolünün farklı sırada çalıştığını gösterdi. Yazma öncesi yetki sırası, gerçek koşullu yazmayı kullanan sentetik istemciler, kapanış okuması ve alan doğrulaması düzeltildi. DU155’in bağsız Home senaryosu ilk denemede zaman aşımına uğradı. Pasif okumayı yapan çağrının türü artık doğrudan `useDailyMessage` içinde izleniyor. Yama tekrarında yakalanan Git yeniden adlandırma yorumu da kaldırıldı. Eski başarısızlıklar ve dış doğrulama engelleri korunuyor.

## Son Foundation ve Health sonuçları

Tam Foundation, Chromium’da **968/968**, WebKit’te **968/968** geçti. Her iki komutun çıkış kodu 0. Altı yeni regresyon iki tarayıcının raporlarında aynı kimliklerle mevcut. 16 ürün tanımının 99 mantıksal alanı veri sözlüğüyle eşleşti. 32 `localRegressionRequirements` kaydı ve atıf yapılan 51 betik karşılaştırıldı.

HC-149.0 kataloğunda 17 suite ve 193 benzersiz case var. 178 güncel case’in 162’si uygulamada, 16’sı yerel tarayıcıda. 15 ek case dış kanıt bekliyor. Her iki yerel Health simülasyonunda 149 PASS, 13 BLOCKED, 0 FAIL görüldü. Engeller `H04-019`, `H05-001`–`H05-009`, `H08-005`, `H09-004` ve `H12-031`. Bunlar barındırılan şema, içerik, Ay ve çalışma zamanı kanıtı gerektirir.

**NOT_RUN** — Gerçek hedefte Deno ve koşullu yazma yarışı, cihaz testi, fiziksel DB geçişi, Base44 kod/şema eşitlemesi, yayın, canlı Full Health ve Security Scan çalıştırılmadı. Ana dala birleştirme ve yayın kararları sahibinde. Dağıtım ve fiziksel silme kabulü verilmedi.
