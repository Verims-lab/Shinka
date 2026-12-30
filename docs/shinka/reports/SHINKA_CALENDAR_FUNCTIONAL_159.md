# Calendar kaydının doğrulanması ve işlevsel Health

**Buildmarker-159 / HC-153.0 · Test · 30 Aralık 2026 UTC**

## Sonuç

İncelenen kullanıcı için dönem veritabanına bir kez yazılmış. Sunucu, yazmadan sonraki doğrulamada hız sınırına takılmış. Sonraki okumalar doğru dönemi görmesine rağmen 158, ilk işlemin makbuzunu tamamlayamıyordu. Bu yüzden arayüz “Kayıt henüz doğrulanamadı” durumunda kaldı. 159, sonuç hâlâ aynıysa yalnız o işlemin makbuzunu tamamlayıp bağımsız olarak doğruluyor. Dönem, onam ve onam olayı tekrar oluşturulmuyor.

Yayımlanmış uygulama incelendiğinde 158 çalışıyordu. 159 için gerçek hesapla yazma ve fiziksel cihaz kabulü henüz **NOT_RUN**. Aşağıdaki ekran ve kesinti testleri yerel kanıttır. Hedef kullanıcının verilerine müdahale edilmedi.

## Kaynak ve kanıt

`Verims-lab/Shinka` içinde fetch sonrası Test ve origin/Test `29b543a1cd6e4b70beb5094b3d21feb88f5b18c8`, origin/main `881a52cf65266f3565cdd8f3558e77dfce09650e` idi. Başlangıçta çalışma ağacı temizdi. Test bir commit ile fast-forward edildi. PR 141 birleştirmesinin kaynak ağacı aynıydı. Referans [158 / HC-152.0](SHINKA_ARCHITECTURE_158.md). Test talimatı uygulandı. AGENTS.md ve diğer dallar değiştirilmedi.

**Video.** Yaklaşık 57,6 saniyelik kayıtta telefon saati 23.51–23.52. Dosyanın gönderildiği saat olayın saati olarak kullanılmadı. Yaklaşık 8. saniyede Calendar, 15. saniyede seçilen gün, 16,9. saniyede işaretli sağlık onamı ve etkin düğme görünüyor. 17,9. saniyede kaydetme başlıyor. 43. saniyede hâlâ sürüyor. 45. saniyede doğrulanamadı uyarısı beliriyor. Sonraki aya geçişte de uyarı kalıyor. Videoda cihazın derleme kimliği veya HTTP cevabı görünmüyor.

**Salt okunur yayımlanmış kanıt.** Base44 veri ekranında yalnız bildirilen kullanıcıyla ilişkilendirilen satırlar incelendi. İlk onamlı `add` için bir `UserCalendarAction` PENDING ve `result_revision` boştu. Geçerli bir `UserHealthConsent` GRANTED, bir eşleşen `UserHealthConsentEvent` ve seçilen günde bir `UserPeriodRecord` vardı. İlgili şemada `recovery_started` dâhil beklenen alanlar görüldü. Alan eksikliğini destekleyen bir hata saptanmadı. Kullanıcı kimliği, gerçek sağlık tarihi, native satır kimlikleri, ham istek kimlikleri ve ekran görüntüleri rapora alınmadı.

Genel giriş sayfası için `checkPublishedOnboarding.mjs` TR ve EN dillerinde 320, 360, 390 ve 430 pikselde 8/8 kez **Buildmarker-158** gösterdi. 159 bekleyen sürüm kontrolü bu nedenle **FAIL** ile çıktı. Bu gözlem olay anındaki cihaz önbelleğini doğrulamaz. Base44 Monitoring ve Calendar işlev günlüklerinde çalışan sunucu kimliği `calendar-readback/158` idi. Tüm dağıtımın kaynak dosyalarıyla birebir aynı olduğu iddia edilmiyor.

**30 Aralık, telefonun gösterdiği yerel zaman aralığı.** Saat 23.52, UTC+3 için 20.52 UTC’ye karşılık geliyor. Aşağıdaki süreler sunucunun ölçümü. Bekleme sütununda gözlenen en büyük SDK bekleme önerisi var. Bunlar kullanıcının ekranda geçirdiği süreyle toplanmaz.

| Saat | İşlem ve HTTP sonucu | Süre | Fiziksel okuma / yazma | SDK 429 / okuma tekrarı | Bekleme | Kanıt |
|---|---|---:|---:|---:|---:|---|
| 23.52.07 | SAVE add, ilk onam, 429 | 6.088 ms | 64 / 4 | 3 / 2 | 2.000 ms | CALENDAR_READBACK, ACKNOWLEDGED, NOT_VERIFIED |
| 23.52.20 | STATUS_CHECK, 200 | 7.969 ms | 22 / 0 | 2 / 2 | 6.000 ms | RESULT_OBSERVED_RECEIPT_PENDING |
| 23.52.27 | STATUS_CHECK, 200 | 4.114 ms | 22 / 0 | 2 / 2 | 3.000 ms | RESULT_OBSERVED_RECEIPT_PENDING |
| 23.52.34 | STATUS_CHECK, 200 | 1.188 ms | 28 / 0 | 0 / 0 | — | RESULT_OBSERVED_RECEIPT_PENDING |
| 23.52.46 | Sonraki Calendar doğrulaması, 429 | 10.052 ms | 29 / 0 | — | 9.000 ms | CALENDAR_RESPONSE_VERIFY |

İlk istekte `CALENDAR_GRANT_PERIOD` sırasında `UserHealthConsent.filter`, ardından `CALENDAR_READBACK` sırasında `UserProfile.filter` ve `UserHealthConsent.filter` hız sınırı gördü. Sunucu `CALENDAR_OPERATION_FAILED`, tanı olarak `RATE_LIMITED` ve `retry_after_ms=2000` döndürdü. Yazma onayı ile son okuma birbirinden ayrılıyor. Sonraki başarılı durum okumalarında sıfır yazma var. 23.52.41’de Pattern da 429 aldı. Bu, ortak kota baskısıyla uyumlu ancak kota eşiğini veya trafiğin kaynağını kanıtlamıyor.

Günlükler kimliksiz olduğu için her isteği aynı cihaza veya üçünü de otomatik kontrole bağlamak mümkün değil. Kayıt sayıları, hedef gün, işlem tipi, zaman, çalışan sürüm ve kodla yeniden üretim aynı arızayı gösteriyor. İlk onam ve sonuç doğrulama yolu ortak. Diğer kullanıcılar için görülme sıklığı ölçülmedi.

## Düzeltme ve sınırlar

| Adım | Uygulama | Doğrulama |
|---|---|---|
| Salt okuma | `calendarOperation` normal açılışta veya durum isteğinde tekil uygun niyeti ve gözlenen sonucu ilişkilendirir. | Okuma makbuzu değiştirmez. `observedRevision` tek başına başarı değildir. |
| Ayrı tamamlama | `calendarService`, `calendarController` ve `useCalendar` özgün işlem kimliği, başlangıç revizyonu ve gözlenen sonuç özetiyle `finalize` gönderir. | Yeni bir ekleme, taşıma, silme, onam veya eksik işlem sürdürme çağrısı gönderilmez. |
| Sunucu doğrulaması | `nativeCalendarPersistence` makbuzdaki niyeti kurar, parmak izini, gün uygunluğunu, kimliği, Terms, sahiplik, onam, olay, geçmiş ve rakip makbuzları denetler. | Yeniden gözlenen sonuç native kimlik dâhil aynı olmalı. Başlangıç revizyonu ile işlem sonucu bağdaşmalı. |
| Kalıcı sonuç | Mevcut koşullu `updateMany` yalnız özgün PENDING makbuzunu APPLIED yapıp `result_revision` yazar. | Kalıcı makbuz ve sonuç tekrar okunur. Eşleşen APPLIED yeni yazma gerektirmez. Arayüz ancak doğrulanmış projeksiyonla başarı gösterir. |

Belirsiz yerel işlem için en fazla iki otomatik durum okuması var. Sunucu bekleme süresi korunuyor. Aynı işlem için her biri yeniden gözlenmiş sonuç gerektiren en fazla iki makbuz tamamlama denemesi var. Gizli ekran veya çevrimdışı bağlantı yeni iş başlatmıyor. Sadece PENDING görmek tekrar hakkı vermiyor. Uygulamayı yeniden açınca da mevcut sonucun kanıtı aranıyor. Silme onay penceresi ikinci kez açılmıyor. Teknik kontrol veya devam düğmesi eklenmedi.

Yazılmamış dönem, eksik onam olayı, çekilmiş onam, değişmiş kullanıcı veya Terms, çelişkili makbuz ve uyuşmayan sonuçta işlem başarılı sayılamaz. Süren 429 veya ağ kesintisinde bekleme sınırlı kalır ve kullanıcı daha sonra tekrar açabilir. Kapsam, verisi zaten gerçekleşmiş işlemin makbuzudur. Yarım kalan farklı bir işlemi yeniden yazma izni vermez. Çok satırlı transaction ve eşzamanlı istekler için platform düzeyinde tekillik garantisi varsayılmadı. Şema, tablo, indeks veya yeni kalıcı işlem kaydı eklenmedi.

## Eski Health neden geçebiliyordu?

HC-152.0 içinde H08-004 sentetik SDK kullanıyordu. H08-005 gerçek ortamın önkoşullarını okuyordu. H13-015 ve H12-049 yalnız yerel kapsamdaydı. H08-901, olağan 162 maddelik uygulama içi planda çalışmıyordu. Önceki testlerde bekleyen bir sonuç ayrıca tamamlanabiliyor, bazı ekran denemelerinde bunu test yardımcısı yapıyordu. Uygulamanın, ilk onamdan sonraki 429 üzerinden kendi kendine doğrulanmış bir kayda ulaşması zorunlu değildi. Bu nedenle olağan PASS gerçek kayıt başarısını göstermiyordu.

**Bu hatayı yakalayan iki ayrı sınama var.** CU21, aynı arızayı her yerel koşuda üretecek şekilde React Calendar ekranından gerçek servis ve işleyiciye gider. H08-901, yayımlanmış uygulamada gerçek ilk onamı, başarıyı, tek kaydı, yeniden açılıştaki aynı kimliği ve bağımsız depolama kanıtını zorunlu kılar. Gerçek ortamda 429 zorla üretilmez. Hata tekrar ederse yalnız bir dönemin görünmesi işlevsel PASS vermez.

| Bağlantı | Değişiklik |
|---|---|
| H08-004 → CG159 | Aynı sonucu eşzamanlı tamamlayan iki istemci, idempotent tekrar ve değişen kimlik, yetki, sonuç, geçmiş, niyet veya onam için ret. |
| H13-015 → CU21 / CU22 | İlk onam ve çift dokunma, kayıttan sonraki 429, mevcut onamla kayıp yanıt, başka aydaki kaydın yeniden açılışı. Silme testinde gerçek tamamlama bekletilirken erken başarı ve ikinci silme engellenir. |
| H12-049 → FH01–FH03 | Test kullanıcı sınırı, imzalı envanter, erişim değişikliği, kayıt değişimi, temizliğin başarısızlığı ve yanlış PASS koruması. |
| HF işlevsel planı | HF01, H08-901 ve HF02–HF08. Dokuz adım ayrı çalışır. H08-901 eski kimliğini korur. Yeni sekiz adım normal Health sayısına eklenmez. |

Standart kayıt sayısı 17 suite ve 193 benzersiz case. 162 uygulama içi, 16 yerel, 15 harici kanıt. `localRegressionRequirements` içinde 36 benzersiz bağlantı var. Olağan planda emekliye ayrılan case yok. Statik, sentetik ve canlı gözlemler `evidenceByClass` ile ayrılıyor. Standart raporda işlevsel kabul her zaman NOT_RUN ve hazır bilgisi kapalı. Ayrı işlevsel rapor, doğru sürüm ve sırada dokuz kanıt ile temizlik tamamlanmadan hazır olamaz.

## İşlevsel testi çalıştırma

[Kurulum, her adımın kanıtı ve güvenlik sınırları](../SHINKA_RELEASE_HEALTH_CHECK.md#hosted-functional-health)

1. Yalnız gerçek hedef uygulama test için onaylıyken, admin olmayan boş ve özel bir test kullanıcısı belirleyin. Sunucuda `SHINKA_FUNCTIONAL_USER_ID` bu hesabın native kimliği olmalı. SDK uygulaması `ADMIN_TEST_TOOLS_APP_ID` ile aynı olmalı. `ADMIN_TEST_TOOLS_ENVIRONMENT` gerçek TEST veya PREVIEW ortamını belirtmeli. `ADMIN_TEST_TOOLS_PREVIEW_KEY` en az 32 karakterlik özel anahtar olmalı. Preview ve yayımlanmış uygulamanın ayrı veri kullandığını varsaymayın.
2. Eşleşen kaynakta desteklenen Node ve npm ile `npm ci`, `npx playwright install chromium` ve `node scripts/runFunctionalHealth.mjs` kullanın. Görünür ilk pencerede admin olarak giriş yapın. Gerekirse aynı sekmede `/internal/health` adresine dönün ve **İşlevsel testi ve temizliği başlat** düğmesine basın. Normal Health bu işlemi başlatmaz.
3. Ayrı pencerede sadece test hesabıyla giriş yapın. Yaş ve Terms kararlarını kendiniz verin. İsim ekranında bekleyin. Sürücü koşu etiketini ve sentetik doğum tarihini girip sağlık adımını atlar. Calendar’da onam metnini okuyup kabul ediyorsanız yalnız kutuyu işaretleyin. Kaydı sürücü başlatır. Program gerçek bir kullanıcı adına onam üretmez.
4. HF01 profil ve ilk günlük atamasını, H08-901 ilk dönemi, HF02 mevcut onamla kayıp yanıt ve çevrimdışı dönüşü, HF03 aynı kimlikle taşımayı, HF04 onaylı silmeyi, HF05 geçersiz ay, anonim erişim ve ağ hatası ayrımını, HF06 profil, dil ve manuel temayı, HF07 günlük atamasına göre Pattern kategorisini doğrular. HF08 yalnız bu koşunun verilerini temizler. İşlevsel JSON raporunu Health Center’dan indirip test penceresini kapatın.

Admin tarafında genel komut veya kayıt yaratma yolu yok. `internalHealth` yalnız kapsamı kapalı başlatma, inceleme ve temizlik işlemlerini kabul eder. Uygulama ekranları farklı bir oturumdaki normal kullanıcıyla çalışır. İlk envanter boş olmalıdır. İmzalı koşu en fazla 30 dakika geçerlidir. Koşu etiketi, zaman, gerçek eylem kimlikleri, native kimlikler ve kayıt özeti kontrol edilir. Silmeden önce her satır tekrar doğrulanır. Kimlik, Terms, diğer kullanıcılar, ortak içerik, Ay ve yapılandırma temizliğe dâhil değildir. Beklenmeyen satır veya hata işlemeyi durdurur. Tarayıcı kesilirse temizlik tamamlanmamış olabilir. O hesabı ayırın, koşunun kesin kayıtlarını inceleyin ve yokluğu doğrulamadan tekrar kullanmayın. Toplu sıfırlama yapmayın.

## Doğrulama kaydı

- **Önce kırmızı.** Kaynak düzeltmesinden önce Chromium’da CU21 tek başına FAIL verdi. Gerçek Calendar bileşeni, servis ve istek işleyicisi üzerinden çift dokunmada bir istek gönderildi. Dönem yazıldıktan sonra onam okuması 429 aldı. `CALENDAR_UI_TIMEOUT persisted period left PENDING after 429` ile test durdu. Erken başarı beklentisi eklenmedi ve zaman aşımı uzatılmadı.
- **Düzeltmeden sonra.** CU21 ilk onam, olay, makbuz ve dönemden birer tane bulunduğunu, makbuzun APPLIED olduğunu ve yeniden açılışın ikinci kayıt yazmadığını doğruladı. CU22 mevcut onamda yazma cevabı kaybolduktan sonra yeni ekranın `read → finalize → read` sırasıyla aynı kimliği koruduğunu gösterdi. CG159, rakip iki istemcinin tekrarında fiziksel dönem yazılmadığını ve uyumsuz durumların reddedildiğini sınadı.
- **Yerel ekran provası.** Chromium ve WebKit’te ürün derlemesi ile gerçek işlev adımları, yerel HTTP sunucusu ve sentetik SDK deposu kullanıldı. Yalnız bu geçici provada hedef loopback, kimlikler ve etkileşimler sentetikti. Gerçek kullanıcıların oturumlarına erişilmedi. İlk kaydın son okumasında 429, sonraki durumda HTTP 200 ve PENDING, ardından `finalize` için HTTP 200 ve VERIFIED görüldü. İkinci ekleme isteği işlendi ve yanıtı tarayıcıya teslim edilmedi. Tekrar bağlanma, açılış, taşıma ve iki onaylı silme sonunda beş ayrı APPLIED makbuz, sıfır dönem vardı. Dokuz adımın kontrolleri iki motorda sağlandı. Kalan 10 test satırı kaldırıldı ve yeni okuma boş döndü. Bu sayılar gerçek ortamdaki kayıt sayısı veya kabul sonucu değildir.
- **Yönetici sınırı.** Yerel Chromium ve WebKit denemelerinde gerçek `internalHealth` girişinde normal kullanıcı 403, yetkili yönetici 200 aldı. Sürücüsüz Health Center düğmesi ilave sunucu çağrısı yapmadı. 360 pikselde taşma görülmedi. İndirilen dokuz adımlık raporda BLOCKED, `ready=false` ve temizlik NOT_RUN doğrulandı. Sentetik giriş denemesinde her inceleme ve son temizlik de gerçek işlev girişinden geçti.
- **Önceki denemeler.** Bir paket denemesinde HB01, görünümün doğrudan paylaşılan sunucu modülüne başvurduğunu buldu. İçe aktarma Foundation katmanına taşındı. Eski silme testi, zaten silinmiş satırın makbuzunu test yardımcısıyla kapatıyordu. Şimdi gerçek tamamlama isteği duraklatılıp onay penceresi, erken başarı ve ikinci fiziksel silme denetleniyor. Bir Chromium denemesi başlangıçtaki sentetik Terms 429 nedeniyle oturum açamadı. Eşik, assertion ve başarısızlık sınıfları korunarak yeni koşu alındı.

| Kontrol | Sonuç ve sınır |
|---|---|
| Foundation Chromium / WebKit | `npm run test:foundation` ve `FOUNDATION_BROWSER=webkit npm run test:foundation` tam koşuları çıkış 0. Her motorda aynı 988 benzersiz test geçti. Başarısız veya engellenen Foundation testi ve sayfa hatası yok. Gerçek App ekran matrisleri ve yerel Health raporu kontrolleri de tamamlandı. |
| Standart Health simülasyonu | Her motorda 162 case, 149 PASS ve 13 BLOCKED. 31 statik ve 108 sentetik PASS. LIVE_RUNTIME sınıfında 10 PASS ve 13 BLOCKED yerel tarayıcı veya ikame sunucu ortamına ait. Yayımlanmış ortamın kabulü ayrıca gerekir. |
| Backend ve SDK | `verifyCalendarGrantRegressions` 376 PASS, 0 FAIL. Session 9, admission 15 kontrol. CG06 ve Calendar kota senaryoları geçti. GeoNames taşıma testi 0.8.54, 0.8.57 ve 0.8.75 ile 12/12 geçti. Deno veya canlı kota kanıtı değildir. |
| Model ve bağlantılar | 25 yerel tanım doğrulandı. 16 ürün modelinin 99 alanı tür ve zorunluluk dâhil veri sözlüğüyle eşleşti. İki motorda 36 kapsam bağlantısı, atıf yapılan 454 test kimliği ve 50 betik yolu kontrol edildi. Yeni belge bağlantılarının dosya hedefleri mevcut. |
| Kalite | `npm ls --depth=0`, `npm ls --all`, `recordBuild.mjs --check`, Repo Health, lint, typecheck, build ve `git diff --check` geçti. |
| Bağımlılıklar | Kilitli `npm ci --offline`, npm 11.21.3 sürüm yaşı denetimi, `npm audit --json` ve `npm run security:deps` geçti. Bildirilen açık sayısı 0. |
| Performans | Tek Bitir 11 örnek. Birleşik ilk onam, izli maliyet, kesinti ve yeniden açılış, startup, Pattern, günlük referansları, bildirimler, çekirdek veri ve eski silme ölçümleri yerel olarak geçti. 180 geçişte 0 hata. Harici font isteği yerel koşuda engellendi. |
| Paket bütçeleri | İlk JS 485.673 / 500.000 bayt, gzip 163.661 / 165.000. CSS 67.494 / 90.000, gzip 14.772 / 16.000. Dinamik ve statik içe aktarma çakışması ile büyük parça uyarıları sürüyor. |
| Yayımlanmış 159 / fiziksel cihaz | İşlevsel koşu BLOCKED, gerçek yazma ve cihaz kabulü NOT_RUN. Yayımlanmış sürüm 158. Ayrı ve onaylı boş test oturumu hazırlanmadı. Canlı Full Health ve Security Scan çalıştırılmadı. |

Her iki yerel Health koşusunda ortak `readEvidence` isteği erişilememe senaryosu için 503 döndürdü. Tek isteği paylaşan H04-019, H05-001–H05-009, H08-005, H09-004 ve H12-031 engellenmiş kaldı. Bu koşullarda gerçek içerik sayımı veya canlı yazma başarısı çıkarılamaz. Gerçek sunucudaki salt okunur tespitler yukarıdaki 158 olay incelemesiyle sınırlıdır. Bağımsız ek bir yerel Health çalıştırma isteği izin incelemesinde zaman aşımına uğradı. Aynı Health ve rapor denetimleri mevcut iki tam koşuda çalıştı.

### Çağrı maliyeti

`measureOnboardingJourney.mjs --with-calendar --trace-costs --access-flows` ile sabit pencerede başarı yolunda 158 ile aynı sayılar elde edildi. Kota sütunu list/filter/count modelini kullanır. SDK toplamına get, auth ve yazmalar dâhildir.

| Kesintisiz yerel yol | İşlev | Kota okuması | get | auth | Yazma | SDK toplamı |
|---|---:|---:|---:|---:|---:|---:|
| İlk onamlı kaydetme | 1 | 69 | 9 | 9 | 5 | 92 |
| Calendar açılışı ve kaydetme | 2 | 80 | 11 | 11 | 5 | 107 |
| Birleşik yolculuk | 12 | 153 | 32 | 31 | 13 | 229 |

İç içe satırlar toplanmaz. **60 saniyede 90 kota okuması hedefi 63 okuma aşılıyor.** Bu paket kota aşımını ortadan kaldırmıyor. Yerel kesinti provasındaki Calendar sunucu sayacı başarısız ilk istekte 54 fiziksel okuma ve 4 yazma, sonraki durum kontrolünde 20 okuma ve 0 yazma, ayrı tamamlamada 43 okuma ve yalnız makbuza 1 yazma kaydetti. Bunlar modeldeki kota sayısından farklı sayaçlar. Ek kanıtın maliyeti yalnız kesinti yolunda oluşuyor. Canlı tekrar sayıları ve bekleme süreleri farklı olabilir.

## Yayın sırası

1. Sahip, Test değişikliğini main’e alır. 158’in 25 tanımını ve mevcut makbuz alanlarını doğrular. Veri taşınmaz ve kullanıcı kayıtları sıfırlanmaz.
2. Eski Calendar yazmalarının bitmesi beklenir. `calendar` ve `internalHealth` ile eşleşen shared kaynaklar ve ardından arayüz Base44’e eşitlenir. Birlikte yayımlanır. Buildmarker-159, HC-153.0, `calendar-readback/159` ve gerçek uygulama kimliği kontrol edilir.
3. Doğrulanmış test hesabıyla ayrı işlevsel koşu yapılır. Temizlik dâhil rapor saklanır. Etkilenen hesabın normal Calendar açılışında uygun eski makbuzun APPLIED olduğu, tek dönem kimliğinin ve onam olayının korunduğu salt okunur olarak doğrulanır. Aynı dönemi tekrar eklemeyin.
4. Canlı Full Health ve Security Scan sahibi tarafından ayrıca çalıştırılır. Fiziksel cihaz ve çoklu cihaz kanıtları ayrı kalır. Geri dönüşte işlevsel koşuyu ve yeni yazmaları durdurun, devam eden işlemleri ve temizliği kontrol edin, veri ve şemayı koruyarak eşleşen 158 paketine dönün. 158’in bu makbuzu otomatik olarak kapatamadığını dikkate alın.

[Güncel devir belgesi](../SHINKA_BASE44_CONTINUATION.md#current-handoff) · [Mimari](../SHINKA_TECHNICAL_ARCHITECTURE.md) · [Veri sözlüğü](../SHINKA_DATA_MODEL.md) · [İş akışı](../SHINKA_BUSINESS_FLOW.md) · [Güvenlik](../SHINKA_SECURITY_PRIVACY.md) · [Geliştirme notları](../SHINKA_DEVELOPMENT_NOTES.md)
