# Shinka iOS ve Android yayın denetimi · 109

**Tarih:** 6 Aralık 2026. **Aday:** Buildmarker-109 / HC-108.0. **Karar:** ODAKLI YEREL DOĞRULAMA TAMAM; TAM TARAYICI, CANLI VE CİHAZ KABULÜ AÇIK. Bu rapor önceki sürümün 884/884 sonucunu yeniden kullanmaz.

## Sürüm ve yetki sınırı

- Başlangıçta editör `main` / `origin/main`, `4eda720` ve Buildmarker-108 / HC-107.0. GitHub bağlantısı Base44’de aktif `Verims-lab/Shinka`; yerel uzak dal referansları değişmedi. Kullanıcının açık `main` istisnası yalnızca 109’da geçerli. Dal değiştirilmedi, elle Git push/merge veya yeni yayın yapılmadı.
- Anonim HTTP 200 ile yayımdaki `/assets/index-CzcPy5lc.js` ve işaret parçası `buildMarker-0ZFUopLe.js`, `Buildmarker-108` doğrulandı. Bu bir HTTP/asset gözlemi; OAuth veya kullanıcı ekranı testi değil. 108 raporunun daha eski yayımlanmış 107 gözlemi tarihsel kaldı.
- Dağıtılmış arka uç envanterinde 14 işlev kayıtlı. `applicationSession` giriş kaynak gövdesi ve Calendar’ın `healthReadRetry` modülü yönetim API’sinden seçili olarak okundu; iki kaynak, 108 tabanındaki ilgili uygulama sözleşmeleriyle tutarlı. Tüm dağıtım paketlerinin byte/hash eşitliği ve kimlikli canlı işlev çalışması doğrulanmadı. Adayı yayımdaki 108 ile aynı sürüm saymayın.
- Apple ve Google platform giriş yöntemleri korunuyor. Canlı hesaplara ve rollere, Sariverim dâhil, dokunulmadı. Veri temizliği, şema/izin değişikliği, Test Data ayarı, iş akışı veya scheduler aktivasyonu yapılmadı. Yayın, canlı Full Health ve Security Scan kullanıcıya ait.

## Bulgular, nedenler ve düzeltmeler

| Bulgu | Kök neden ve düzeltme | Doğrulama |
| --- | --- | --- |
| Günlük geçmişte sayfa sınırında kayıt kaybı | 100 satırlık `skip` ilerlemesi, ilk sayfadan sonra bir önceki satır kalkınca sıradaki adayı atladı. Owner + tarih filtresinde artan native ID ile keyset ve en fazla 4.000 + 1 satır uygulanıyor. Bozuk, yabancı, yinelenen/geriye giden ID sonucu reddediliyor. Son sonda yalnız bir satır isteniyor. ID-only MessagePair, mevcut kazanan seçimi, yazmadan önce/sonra admission ve bağımsız readback aynı. Bu, geçmişin transaction snapshot’ı değildir. | DH01 tabanda 204/205 ile başarısız, adayda 205/205. DH02–03 ve ID15 geçti. Gerçek SDK 0.8.54 ve 0.8.64, loopback HTTP. |
| Saklanan Pattern sekmesi görünmese de timer uyanıyor | Önceki timer, okuma yapmaması doğru olsa da gizlide ve oturum kapanışından sonra kendini yeniden kuruyordu. Etkin sekme/görünür belge sınırı timer’ı durduruyor; dönüşte mevcut coalesced okumayı ve tek timer’ı yeniden başlatıyor. Son doğrulanan kartlar gizlide korunuyor, kapanmış oturum yeniden silsile kurmuyor. | PF04 taban gözleminde gizlide 1 timer; adayda 0. PF01–PF04 geçti. |
| Tek hesap değişimi iki tam invalidation olayı üretebiliyor | Önceki AuthContext, sahibi hem Terms imzasına hem privacy anahtarına katıp ayrı olay yayıyordu. Sahip/Terms/privacy karşılaştırması bir kez yapılıyor; hesap veya Terms değişiminde tam olay, değişen yalnız health revision ise sağlık olayı. Yalnız süre/istek ayrıntısı olay çıkarmaz. İlk yükleme, BFCache yeniden doğrulaması, gerçek ret ve geçici hata davranışı korunuyor. | SS17 saf geçiş testi, SS01/SS02 ve AR01–AR08 geçti. Gerçek AuthProvider üzerindeki SS18 tarayıcı gerektirir: NOT_RUN. |
| Artık çalışmayan OAuth consent ekranı | `src/pages/OAuthConsent.jsx` silindi. App route, statik/dinamik import, işlev/çağrı adı, test ve aktif giriş akışında referans yok; önceki kaynaklar bunun bazı senkronlarda yeniden belirdiğini belgeliyor. Sunulan Apple/Google SignIn ve Terms kapısı farklı. Tarihsel referanslar ve kaynak belgeler korundu. | Kaynak bağımlılık/route taraması ve yerel üretim paketi. Tek silinen dosya budur. Seeded Login/Register/Password/MFA/AuthLayout, gizlilik toparlanması, tarihsel receipt ve planlı bildirim altyapısı saklandı. |

Mimari: App/Onboarding route’ları yalnızca kabul edilmiş ekranı seçer; UI’nin servisleri, servislerin istemci SDK sınırını, arka ucun native kimlik/sahiplik ve domain kurallarını yönettiği ayrım korundu. AuthContext’teki yinelenen karşılaştırma, platform IO’dan bağımsız iki küçük oturum fonksiyonuna taşındı; Pattern’in timer’ı React tab yaşam döngüsünden ayrı test edilebiliyor. 384 satırlık OnboardingScreen’de form sunumu zaten ayrı, kalan gövde aynı intent, geç settlement ve Back sınırlarını birlikte taşıyor. Calendar controller’da seçim, projeksiyon ve doğrulama farklı yardımcılarla ayrılıyor; native writer’ın aynı görünen kontrolleri fiziksel yazıdan önce/sonra farklı yetki anlarına ait. Geniş tarayıcı testi çalışmadan bunları mekanik olarak bölmek ya da paylaşmak riskli; bu paket yapmadı. Repo Health’in statik grafiğinde döngü, yasak sunucu→istemci bağı veya başlangıca taşınmış admin araçları yok; bu sonuç tüm latent/dinamik bağlantıların kanıtı değildir. Ürün ekranı, metin, tema, dil, görsel, safe-area ve navigasyon değişmedi. Takvim teknik Check/Continue düğmeleri geri gelmedi. Onboarding cycle/First Shinka geç yazı için salt okunur doğrulama, Home’da yeni profil adı ve aynı Health makbuzu toparlanması korunuyor.

## Veri envanteri

Fiziksel kaynakta 20 domain şeması, 8 backend-only operasyon şeması ve native User (29 toplam). Sahip sütunu mantıksal kapsamı, son sütun gerçek ya da geleceğe saklanan sorgu ailesini gösteriyor. Bunlar canlı kayıt adetleri değil.

| Entity | Amaç ve sahip | İlişki ve büyüme | Başlıca sorgu |
| --- | --- | --- | --- |
| User | Native kimlik, rol | Hesap başına native ID | Auth me, native User ID, yetkili araç |
| UserProfile | Profil/yaşam durumu, kullanıcı | User; mantıksal tekil | Owner eşitliği + ACTIVE, en fazla 2 |
| UserPreferences | Dil/tema/zaman, kullanıcı | User; mantıksal tekil | Owner eşitliği, sınırlı projeksiyon |
| UserTermsAcceptance | Sürümlü açık kabul, kullanıcı | User, sürüm/intent; olaylarla artar | Owner + sürüm, kabul sırası ve sentinel |
| UserHealthConsent | Güncel sağlık izni, kullanıcı | User; mantıksal tekil | Owner + güncel GRANTED/withdrawal |
| UserHealthConsentEvent | Grant/withdrawal geçmişi, kullanıcı | User + iznin sürümü/zamanı; append | Owner ve kesin olay/zaman kanıtı |
| UserCycleSettings | Opsiyonel döngü ayarları, kullanıcı | User; mantıksal tekil | Owner ve onam doğrulaması |
| UserPeriodRecord | Dönem başlangıçları, kullanıcı | User; zamanla artar, taşımada aynı ID | Owner/tarih; Calendar projeksiyonu ve kesin ID |
| UserCyclePrediction | Türetilmiş tahmin, kullanıcı | User/period ID; bakım ve uyumluluk | Owner ile temizleme; güncel Calendar hesaplaması okumada |
| UserCyclePhaseDay | Türetilmiş faz günü, kullanıcı | User/period; tarih bazlı | Owner ile sınırlandırılmış bakım/temizlik |
| CyclePhaseLookup | Faz referansı, global | Uzunluk/süre/gün, sınırlı kombinasyon | Referans envanteri; güncel domain hesabı doğrudan |
| MessageCategoryLookup | Onaylı kategoriler, global | 6 referans | Sınırlı alanlar ve isim/mapping doğrulaması |
| MessageCategoryMapping | İşaret/faz eşlemesi, global | Kategori native ID; 240 referans | Projeksiyonla tam ve yetkili eşleme kontrolü |
| MessagePair | Onaylı TR/EN içerik, global | Kategori ID; 260’lık onaylı kaynak | Seçimde metadata; sunumda sınırlı ID `$in` ve metin alanları |
| UserDailyMessage | Değişmez günlük aday, kullanıcı | User, kategori ve Pair ID; günlük ve olası eşzamanlı adaylarla artar | Owner+gün, 40 günlük geçmiş ve native ID keyset; Pattern için ayrı 30 gün |
| UserPatternSummary | Türetilmiş özet, kullanıcı | User + kategori ID; eski cache yetki kaynağı değil | Ürün güncel özeti günlük adaylardan hesaplar; bakım owner filtresi |
| MoonPhaseLookup | UTC Ay evresi aralıkları, global | Zamanla uzatılan başvuru verisi | Zaman örtüşmesi, sıralı sınırlı aralıklar |
| NotificationDelivery | Teslim makbuzu, kullanıcı | User ve günlük native ID; teslimlerle artar | Owner/günlük ID, durum ve yeniden planlama; scheduler kapalı |
| AdminAuditLog | Yetkili işlem kaydı, sistem | Aktör/hedef/kayıt ilişkileri; append | Admin/target kapsamı, saklama ve temizlik |
| SystemErrorLog | Sınırlı teknik hata kaydı, sistem | Korelasyon ve saf kod; olaylarla büyür | Kod/işlem/durum; operasyonel inceleme |
| DataProtectionEvent | Gizlilik olayı, kullanıcı/sistem | User; iş oluşturmayla ilişkili append | Owner, tür ve durum |
| HealthDataDeletionJob | Sağlık temizleme işi, kullanıcı/sistem | User + DataProtectionEvent ID; istekle artar | Owner + açık iş, mevcut iş ID’si |
| UserCalendarAction | Sağlık işlemi makbuzu, kullanıcı | User + period ID + intent/revision; eylemle artar | Owner + action ID, pending/peer, revision ve bounded sentinel |
| UserPrivacyRequest | Gizlilik isteğinin durumu, kullanıcı | User + request kimliği; istekle artar | Owner/lifecycle durumu ve kesin istek |
| PrivacyRecoveryReceipt | Kısa ömürlü salt okunur yetkinin hash’i, özel | PrivacyRequest ID, 24 saatlik yetki; makbuzla artar | Hash/istek, expiry doğrulaması; ham anahtar DB log/URL’de yok |
| AdminTestOperation | Test izleri, tombstone ve uyum, admin/özel | Aktör, hedef ve intent; işlemle artar | Target/status ve operation ID; yaşam döngüsü |
| InternalHealthRun | Rapor ve kaydetme makbuzu, özel | run ID, katalog ve private file URI; koşuyla artar | Son rapor projeksiyonu, tam run ID/digest ve sınırlı retention |
| NotificationSchedule | Gezici worker konumu, global özel | Pref ID yalnız sıralama sınırı; mantıksal tekil | Schedule key ve bounded `id > cursor`; etkinleştirilmedi |
| GeoNamesDailyQuota | Paylaşılan dış sağlayıcı kredisi, global özel | Scope, revision, dönen saat kovaları; tekil | Scope + native ID/revision ile claim; şema değişmedi |

**SDK ve ölçek:** 0.8.64 kurulu frontend, 0.8.54 ürün backend pin’i, 0.8.57 kapalı bildirim entry’si. SDK04 kurulu sürümde alan seçimi, cursor `next_cursor`/`has_more`, `count` ve `aggregate.truncated` protokolünü loopback ile sınadı. DH01–DH03 hem 0.8.54 hem 0.8.64’te kullanılan `$gt` + alan seçimi + sabit skip=0 biçimini, SDK03 de iki sürümde koşullu `updateMany` istek ve sonuç şeklini doğruladı. Bu, hosted sorgu semantiğini test etmez. Tam sayı ve salt özet için count/aggregate yararlı; Pattern rakip günlük kayıtlar arasında en erken doğrulanmış adayı seçtiği için `groupBy` satır sayısını tema sayısına çeviremez. Yetkili rapor geçmişi yirmilerde sınırlı projeksiyon, büyük bakım ayrı keyset ile çalışır. Genel domain okuması açık `truncated` döndürür; export değildir. İzinli admin silme/bakım yollarında bazı kayıt başına kesin geri-okumalar var; bunlar rutin ekran açılışından ayrı. Güvenli toplu silmenin de aynı referans/owner kanıtını sağladığı ölçülmeden kaldırılmadı.

Native ID ve başka varlığa götüren anlamlı ID’ler korunur; yeni kopya ID/kolon yok. Bozuk Pair, kategori ve çocuk referansları güvenli hata üretir; canlıdaki sahipsiz kayıt sayısı denetlenmedi. İlişki, indeks ve tekillik tablodaki mantıksal sözleşmelerdir, Base44 constraint’i değil. Tek düz `id` ve koşul içeren `updateMany` mevcut kayıtta atomik claim olabilir; `updated` sonucu kontrol edilmeli. Çok id’li `updateMany`, `upsert` ve diğer batch’ler transaction ya da global tekillik sağlamaz. İmmutable adaylar ve bağımsız guard/readback bu yüzden korunuyor. Türetilmiş döngü/Pattern şemaları aktif hesaplamanın yerine geçmez; yetkili bakım, geçmiş ve toparlanma bağı değerlendirilmeksizin silinmez.

**Kota:** Güncel performans belgesi imzalı kullanıcı ve anonim IP’yi ayırıyor, kullanıcı tarafından tetiklenen admin access okumalarını tetikleyen kişi/IP’ye ayrı kapsam; zamanlanmış görevleri ortak kapsam olarak açıklıyor. Çalışma alanı limit görünümü service role çağrılarını ortak caller olarak sınıflandırıyor; bu iki tanımın Shinka Worker’da hangi kova olarak uygulandığı ölçülmedi. Workspace görünümü list/filter/count için 140/dk, get için 300/dk ve birleşik yaklaşık 400 MB/dk read ile 25 MB/dk write gösterdi; bunlar hiçbir eski 429’un sebebi sayılmadı. Uygulamanın eşiklerini sayısal varsayımla değiştirmedik. Gerçek 429’da endpoint, kaynak aşaması ve sunucu hint’i ayrıştırılır; daha uzun Retry-After korunur. Calendar raw GET bütçesi ve ürün transport katmanları mevcut ayrımı taşır. Setup, Health veya push’u etkinleştirmek bu çözümün parçası değil. İlk günlük atama, kullanıcının mevcut yetkili eylemi/akışı dışında belirsiz yazma için otomatik tekrar almaz.

## Önce ve sonra: ölçümler

Linux x86_64, Node 24.22.1, SDK 0.8.64; `4eda720` ve 109 yerel kaynakları, aynı loopback HTTP, GET başına 12 ms sabit gecikme, işletim sistemi/kablolu ağ emülasyonu yok, HTTP cache yok, bir ısınma ölçümü hariç senaryo/sürüm başına 10 örnek ve karşılıklı sıra değiştirme. Payload, sıkıştırılmamış JSON yanıt gövdeleri toplamıdır; HTTP başlıkları yoktur. Bu tablo ekran veya canlı backend gecikmesi değildir.

| Günlük geçmiş | SDK GET 108 → 109 | Yazma | JSON bayt 108 → 109 | Medyan ms (min–maks) 108 → 109 | Sonuç |
| --- | ---: | ---: | ---: | --- | --- |
| 205, sabit veri | 3 → 3 | 0 | 40.690 → 40.690 | 46,4 (44,7–52,4) → 46,7 (44,2–51,9) | 205 → 205 |
| İlk sayfadan sonra önceki kayıt kaldırıldı | 3 → 3 | 0 | 40.491 → 40.690 | 46,2 (45,0–52,1) → 47,9 (45,4–54,6) | 204 → 205 gözlem; okunmamış aday atlanmadı |
| 4.050 satır, üst sınırı aşıyor | 41 → 41 | 0 | 808.934 → 799.134 | 547,6 (545,5–576,7) → 550,1 (543,3–554,9) | İkisi de açık hata; son sayfa talebi 100 → 1 |

Calendar’ın 108/109 fixture bütçesi aynı: ilk açık 18 okuma/0 yazma; ilk kayıt 129/5; kısmi devam 110/3. Bu sayılar bir canlı kota veya kullanıcı gecikmesi değil. Pattern’in kontrollü saatinde 15 dk gizli bekleyişte işlev isteği 0 → 0, planlı Pattern timer’ı 1 → 0; dönüş bir themes/lunar çifti ve tek timer. Mevcut PF03 koşusunda 10 yaşam döngüsü × 10 toparlanma, mount başına 42 fixture çağrısı, dispose sonrası 0 timer/dinleyici. SS18 app DOM, gerçek BFCache, uzun oturum heap ve odak ölçümleri tarayıcı olmadan yapılmadı.

Eş yapılandırmalı yerel Vite üretim çıktısı, gzip toplamları dosya bazında: başlangıç JS **466.645 / 157.538 → 466.700 / 157.590 bayt** (ham/gzip, 12 asset). Tüm JS 2.155.075 / 721.451 → 2.156.732 / 722.198; CSS 61.369 / 13.169 → 60.890 / 13.098. Başlangıç JS ve toplam CSS mevcut 500.000/165.000 ve 90.000/16.000 yerel sınırları altında. Arka plan 1.668.246 bayt, tek ve aynı PNG; yayımdaki 108 asset boyutu da aynı. Logo, pikseller ve kompozisyon eşitliği kullanıcı kararı olduğundan olası lossless derleme veya art direction bu turda uygulanmadı. Admin ve mevcut lazy rotalar korunuyor. **Başlangıç içeriği, Profile hızlı aç/kapat, sekmeye dönüş, LCP/INP/CLS, mobil decode/CPU ve cihaz belleğinde yeni eş koşullu ekran süresi yok**: `measureTransitions` ve `measureMaintenance` asset çıkardı ama Chromium başlatamadı. Daha az timer veya daha küçük yanıt ekran hızlandı demek değil.

## Health eşlemesi ve yeni koşular

HC-108.0, 188 mevcut vaka ID’sini koruyor. Kaldırılan/yeni Health ID’si yok. H15-005 ve H15-006 çalıştırılabilir durumlarla genişledi; H12-025 yerel SS17–SS18’e bağlandı; H13-013 dış kanıtı daha açık tarif ediyor. Kongruens ve arşiv: `recordBuild.mjs` ile arşiv çalışma kopyasında 109 üretildi; güncel deponun `--check` sonucu 5 paket, kaynak işareti ve tarihçe 109 ile uyumlu. Eski tarihsel raporlar saklandı.

| Gereksinim → test/vaka | Yeni kanıt ve ortam |
| --- | --- |
| Büyüyen geçmiş/owner/limit → H15-005, HR07, ID03, ID15, DH01–DH03 | ID01–ID15 PASS (Node/Vite SSR, izole). DH01–03 iki gerçek SDK sürümünde loopback PASS. HR07 mevcut Health, 109 tam koşusu yok. |
| Arka plan ve uzun oturum → H15-006, PF01–PF04; H15-002 | PF01–PF04 PASS (kontrollü Node/Vite, Events + timer). Fiziksel kilit/heap ve tarayıcı uzun gezinme NOT_RUN. |
| Hesap, rol ve geç yanıt → H12-025/SS01–02, SS17–18; AR01–08 | SS01/02/17, 9 bağımsız session script kontrolü ve AR01–08 PASS (yerel). SS18, gerçek BFCache ve WebView platform verisi NOT_RUN. |
| Kota ve bilinmeyen yazma → H08-004/007, H12-027, H07-007/011/013; RC/CG, OV11–13, CP05/06/08/09, ID12/14 | Mevcut Calendar quota/grant, native entry, SDK02/03/04 ve CP05/06/08/09 yerel PASS; ID12/14 yerel PASS. Bu turda gerçek App OV ve Calendar görsel aksiyon matrisi NOT_RUN. |
| Zaman, yaş, Terms ve doğum/gelecek tarih → TA/OV/RC, DM/PT, H06/07/08 | Mevcut testler korundu. Backend/SDK ön adımları geçti; iki geniş tarayıcı koşusunda yeni ekran/klavye PASS yok. |
| Dil, büyük metin, odak, sheet, alt menü → H13-012/013/015/017/018, mevcut UI kontrolleri | Tasarım ve assertion’lar aynı. Tarayıcı matrisleri NOT_RUN; Android/iOS bağımsız dış kabul. |
| Rapor makbuzu → H03-007, checkHealthReportRecovery | 108 davranışı korunuyor. Yeni tam UI veya canlı Health koşusu NOT_RUN. |

**Yerel komut sonuçları:** Repo Health 19/19, TypeScript, üretilen tarihçe `--check`, `git diff --check`, `npm ls --all` ve `security:deps` (0 açık), mevcut `verifySecurity028` savunma kontrolleri PASS. Üretim ölçüm betikleri iki kaynaktan da asset üretti; bu yayımlanmış çıktı değildir. Editörün lint/build kapısı ayrı. Chromium ve WebKit Foundation komutları, aralarında doğrudan backend/SDK ve Calendar okuma bütçesi kontrolleri bulunan ön doğrulamaları çalıştırdı; iki tarayıcı çalıştırıcısı da mevcut olmadığı için tarayıcı aşaması **BLOCKED / NOT_RUN**, tam suite PASS değil. Tarayıcı kurulum komutu bu ortamda çalıştırılmadı. 108’in 884/884 sonuçları sadece eski macOS kanıtı.

## Sonraki yayın kapıları

1. **Testing Agent:** Bu uygulamada araç erişimi görüldü; kayıtlı test listesi boştu. Bu oturumdan test başlatılmadı. İzole çalıştırıcıda iki kısa senaryo: “Yeni sentetik hesapla opsiyonel adı atla; First Shinka tamamlanıp Home açılırsa aynı günlük atamayı yeniden açınca doğrula” ve “Takvim’e yalnız sentetik kayıt ekle, taşı, yeniden aç ve kaydı sil; önceki tarih geri gelmesin.” Testte global referanslar yoksa önkoşul olarak raporla. Preview/dal adı tek başına izolasyon kanıtı değil; Testing Agent’ın otomatik oturumu gerçek Apple/Google callback değildir. Gerçek OAuth ve cihazlar için ayrı, izinli hesaplar kullan. Üretimde genel test veya temizlik yapma.
2. **Yerel:** Pinned Chromium/WebKit olan ortamda iki tam Foundation koşusu ve performans lab’ı, SS18 ve tüm cihaz ölçüm matrisi. Sağlıklı karşılaştırma için 108 ve 109 aynı cache, font, ağ, CPU, cihaz boyutu ve örnek sayısıyla; içerik hazır olma ve taze yanıtı ayrı ölç. Büyüme riskleri: native keyset’in gerçek kolasyon sırası, 4.000 sınırı, operasyon makbuzu büyümesi, proje özelinde kota ayrımı. 109’un canlı log/HTTP durumu olmadan gerçek 429 sınıflandırmayın. Android/iOS koşularını yalnızca sentetik olmayan fiziksel kanıtla kapatın.
3. **Fiziksel H13-013:** Android ve iOS store build/OS/WebView sürümü, tarayıcı ve donanım kaydı; yeni/yarım/tamam hesaplar, iki gerçek sağlayıcının callback’i, Terms/yaş, ekran kilidi, bağlantı gidip gelme, renderer/process ölümünden sonra güvenli yeniden açılış. Alt menü, sheet, klavye, TR/EN %200 ve geri hareketi; Tab/Shift+Tab ile odaklı öğenin sabit çubuk altında tamamen kalmadığını doğrula. Ayrı sentetik hesapla çıkış ve hesap değiştirme sonrası wrapper cache, DOM storage, cookies ve disk/suspended snapshot’ta kullanıcıya ait değer kalmadığını kontrol et; üretim tokenı ya da sağlık bilgisi artefakta konmaz. Yalnız tarayıcı simülasyonu native PASS değildir. Uygulama sahibi yayın ve canlı Full Health/Security Scan’i yaptıktan sonra güncel BuildMarker/HC, sayımlar, kayıt makbuzu ve dağıtılmış kaynak doğrulanmadan genel yayın kabulü tamamlanmış sayılmaz.

## Resmî kaynaklar · 6 Aralık 2026

- Base44 [Entities SDK](https://docs.base44.com/developers/references/sdk/docs/type-aliases/entities), [Entity schemas](https://docs.base44.com/developers/backend/resources/entities/entity-schemas), [App performance](https://docs.base44.com/Performance-and-SEO/App-performance), [Testing Agent](https://docs.base44.com/documentation/managing-app-data/testing-agent), [developer changelog](https://docs.base44.com/changelog/developers).
- Android [WebView termination](https://developer.android.com/develop/ui/views/layout/webapps/handle-termination), [WebView state](https://developer.android.com/develop/ui/views/layout/webapps/manage-state). Renderer sona erdiğinde eski WebView’ı yok edip yeniden yaratmak ve native saved state boyutunu sınırlamak wrapper işidir; web kodu bu garantiyi vermez.
- OWASP [MASTG-TEST-0320 WebView data cleanup](https://mas.owasp.org/MASTG/tests/android/MASVS-PLATFORM/MASTG-TEST-0320/); W3C [WCAG 2.2 Focus Not Obscured (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html). QA sınırı: gerçek cihaz depo temizliği, gerçek klavye görünürlüğü ve kullanıcıya ait hassas verilerin kontrollü izolasyonu.
