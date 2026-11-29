# Shinka · Buildmarker-094 / HC-093.0

29 Kasım 2026. Bu teslimin dalı `Test`. Başlangıçta yerel ve uzak Test `5b3e3d792112798a8dfe4fea8899a11cbe4a84c8` idi. Test’e özgü commit yoktu. Güncel main `ca8b9ca20e3f8c87117445248bb31063494ae4e5` üzerindeki 40 commit fast-forward ile alındı. Başlangıç sürümü 093 / HC-092.0 idi. Aktif geçmiş şimdi 090–094 arasındaki beş paketi içeriyor. Ayrı duran App Store arşivi ve görselleri Git tesliminin dışında korundu. Aktif paketi teslim eden Git nesnesi `git log -1 --format=%H -- docs/shinka/reports/SHINKA_CORE_AUDIT_094.md` ile bulunabilir. İki dalın teslim anındaki SHA doğrulaması ayrıca kullanıcıya verilir.

## Bulgular ve sonuçlar

| Bulgu | Kanıt ve düzeltme | Doğrulama |
|---|---|---|
| İlk açılış iki sıkıştırılmış boyut bütçesini aşıyordu | 37 erişilmeyen UI şablonu CSS üretimine giriyordu. 32 doğrudan bağımlılık kaldırıldı. İlk toast kullanılıncaya kadar görsel presenter yüklenmiyor. Base44 MFA ve toast giriş noktaları korunuyor. Kuyruktan düşen bildirimin zamanlayıcısı iptal ediliyor. Oturum, sağlık erişimi ve unmount sınırında içerik ve zamanlayıcılar temizleniyor. | Üretim bundle kapısı, dinamik toast açma/güncelleme/kapatma, lazy chunk kaybı ve kullanıcıyla reload. Dosya ve paket adları [ölçüm kaydında](core-audit-094/performance.json). |
| Calendar okumaları genişti ve iki katman aynı erişim hatasını tekrar deneyebiliyordu | Profil projeksiyonu 12 alandan 3’e, tercihler 7 alandan 3’e indi. Aynı sahip doğrulamasında silme ve onam geri çekme birlikte kontrol ediliyor. 429 ve belgelenmiş 503/database_unavailable aynı backend bütçesini kullanıyor. İstemci backend’in üstlendiği okumayı otomatik tekrarlamıyor. Tükenen belgelenmiş DB hatası HTTP 503 ve Retry-After ile taşınıyor. Gerçek 401/403 erişim sınıfında kalıyor. | Aynı fixture üzerinde normal okuma 39 çağrı ve sıfır yazma. Ekleme 177 → 171 okuma, her iki durumda 3 yazma. RC19/RC24 ve CP01/CP02 sorgu, aynı ID, yazma ve readback sınırlarını denetliyor. [Veri ölçümü](core-audit-094/backend-timings.json) |
| Home kaynak eşleştirmesinde tekrarlı arama | Import ve runtime aynı içerik kimliğini kullanıyor. Native kategori ilişkisi ve tam satır eşitliği doğrulanıyor. Yinelenen veya uyumsuz satır seçim yapmayı durduruyor. | 6/240/260 sentetik tam kaynak seçimi, 15 örnek. CPU medyanı 1,469 → 0,625 ms. ID04 ve Health H09-003. |
| Health saklama planında yinelenen kayıtlar son beş raporu yerinden edebiliyordu | Tamamlanmış benzersiz koşular korunuyor. Çelişkili kimlikler güvenli şekilde ayrı tutuluyor. | HR05, H17-003. 10.000 kayıtlık salt okunur planlamanın medyanı 14,925 → 3,916 ms (15 örnek). |
| İptal edilen son Health case’i tamamlanmış görünebiliyor, sonraki koşu önceki ilerlemeyi gösterebiliyordu | İptal son case dönüşünden sonra da denetleniyor. Yeni koşu eski rapor/ilerleme görünümünü temizliyor. Eksik yardımcı test, eksik predicate ve boş çalıştırma başarı üretmiyor. | Health fixture’ında kaydetme, aynı raporu tekrar kaydetme, listeleme ve dosyayı açma. İki motorda sıfır ürün/bakım yazması. |
| Eksik entity örneği ve tekrarlı adlar bütün şemanın kanıtı sayılabiliyordu | Örnek sorgusu yalnız ID istiyor. Boş/filtreli sonuç INCONCLUSIVE. Kanonik envanterin eşleşmesi, tekillik ve durum sözcükleri doğrulanıyor. Sahip ilişkisinin null ile kaldırılması da reddediliyor. | HD17/CL06 ve H04-006, H12-034, H16-007. Servis rolünün gerçek cihaz ve normal kullanıcı sınırları ayrıca açık. |
| Foundation üç eski varsayım taşıyordu | Calendar’ın 090’da kaldırdığı akış boşluğu, görünür 44×44 profil hedefinden ayrıldı. macOS WebKit üzerinde tüm kontroller gerçek Option+Tab sırasıyla geziliyor. Standalone GeoNames kota fixture’ının tarayıcı bağımlılığı giderildi. | 112 konum senaryosu/motor, klavye sırası ve kota için üç SDK sürümünde 12/12 yerel durum. |

## Mobil performans

Aynı sentetik SDK yanıtları, 390×844 Chromium, 4× CPU yavaşlatma, API için 200 ms ve asset için 40 ms gecikme kullanıldı. Her ekran ve açılış türü için beş örnek alındı. Tam Foundation koşularının bitmesinden sonra saklanan 093 ve nihai 094 sırayla ölçüldü (18:05–18:08 UTC). Aşağıdaki süreler etkileşime hazır olma süresidir. Hücreler medyan / en kötü gözlemi ms cinsinden verir. İstek sayıları ve JSON yanıt baytları bu senaryolarda iki sürümde eşittir.

| Ekran | Soğuk önce | Soğuk sonra | Yeniden açma önce | Yeniden açma sonra | SDK istek / yanıt baytı |
|---|---:|---:|---:|---:|---:|
| Onboarding | 421,9 / 515,3 | 412,8 / 416,8 | 345,1 / 363,9 | 343,0 / 343,9 | 2 / 32 |
| Home | 729,9 / 730,5 | 712,2 / 728,6 | 725,3 / 727,9 | 709,9 / 711,4 | 4 / 1.447 |
| Calendar | 806,6 / 820,5 | 798,3 / 800,1 | 767,3 / 777,3 | 761,4 / 761,8 | 4 / 1.434 |
| Pattern | 784,1 / 790,6 | 775,8 / 776,7 | 771,6 / 782,5 | 767,1 / 773,0 | 5 / 2.128 |
| You | 778,3 / 784,1 | 766,6 / 768,2 | 765,4 / 783,9 | 762,8 / 764,9 | 4 / 1.520 |

Soğuk açılış ve yeniden açılış medyanları beş ekranda da düştü. Sekmelerin veri yenilemesinde 12 yönün dördünde medyan yükseldi. Home → Calendar için bu değer 266,6 → 280,0 ms, en kötü gözlem 347,5 → 345,8 ms oldu. Onboarding’in arka plandan dönüş medyanı 21,1 → 21,6 ms oldu. Asıl kazanım indirilen başlangıç kodunda. Başlangıç JS 166.674, CSS 16.804 gzip bayttı. Son entegre build 150.386 bayt JS ve 13.207 bayt CSS üretti. Tekrar üretim bilgileri [execution](core-audit-094/execution.json) ve [performans kaydındaki releaseGate](core-audit-094/performance.json) içindedir. Bütçeler 165.000 ve 16.000 bayt olarak korundu. Kilit dosyası 509 girdiden 423 girdiye indi. Kalan paketlerin sürümleri korunuyor. Tek paketlenmiş ürün görseli olan 1.668.246 baytlık arka planın kaynak hash’i ve mevcut logo geometrisi korundu. Kaldırılan asset yok. Fiziksel cihaz decode süresi ölçülmedi.

Son eşleştirilmiş koşuda sürüm başına 50 açılış/yenileme, 25 arka plandan dönüş ve 5 × 36 sekme geçişi tamamlandı. İki sürümde de çalışma zamanı hatası görülmedi. 12, 24 ve 36. geçişlerde belge sayısı 1 kaldı. Son entegre sürümde 12/24/36 geçişin her birinde 270 dinleyici, 820 DOM düğümü ve bir belge sayıldı. İki oturum/gizlilik dinleyicisi bir kez kaydediliyor. GC sonrası heap her iki grupta da bir miktar arttı. Bu süreyle sınırsız sızıntı veya uzun kullanım garantisi çıkarılamaz. İlk tepki, içerik, etkileşim, işlem zinciri, arka plandan dönüş, decode, transfer, uzun görev, medyan ve maksimum değerler ekran bazında [ölçüm kaydında](core-audit-094/performance.json) bulunur.

## Veri modeli, platform ve güvenlik

29 şemanın amacı, gerçek okuyucu/yazıcıları, sahipliği, projeksiyonu, sayfalaması, büyümesi ve silme ilişkisi [entity envanterinde](core-audit-094/entities.json) yer alıyor. 28 özel şemada doğrudan entity yetkileri kapalı. Native User platform kimliğidir. Sunucu servis rolü kullanan akışların kullanıcı, sahip, admin, Terms, sağlık onamı ve lifecycle kontrolleri kendi giriş noktalarında kaldı. Mevcut günlük kayıtları native MessagePair ID’siyle çözülüyor. Gönderim ve scheduler kapalı.

Kurulu istemci SDK 0.8.64, sunucu pinleri 0.8.54 ve 0.8.57. Üç gerçek SDK ile 42 loopback HTTP isteğinde alan seçimi, cursor, count, aggregate truncation, sınırlı ID+koşul güncellemesi, has_more ve Retry-After sözleşmeleri sınandı. Hosted `contentCounts` üç gerçek sayımı doğruladı. Normal kullanıcıyla FLS, büyük hosted cursor/aggregate ve çekişmeli conditional write kanıtları ayrı kalıyor. Yeni veri şeması veya transaction garantisi eklenmedi. Resmî kaynaklar, tarihler ve kullanılabilirlik kanıtları [Base44](core-audit-094/base44-platform.json) ve [mobil/platform](core-audit-094/mobile-platform.json) kayıtlarında. Önceden ertelenen 12 scanner bulgusunun kabul durumu korunuyor.

## Yayımlanmış uygulama

Kullanılmakta olan Shinka frontend’i Buildmarker-093 / HC-092.0 / PUBLISHED gösterdi. Fonksiyon logları Calendar sürümünü calendar-readback/093 olarak tanımladı. Yönetim işlevinden dönen nativeReadiness otoritesi BASE44_NATIVE_V1, strateji native-continuation/3. Beş özel tablonun her birinden bir okunabilir satır örneği alındı. hostedMutationVerified=false. Salt okunur Terms sorgusu READY ve terms-v1.0 döndürdü. Referans sayıları 6/240/260. Bu sayım kaynak hash veya içerik ithalatı kanıtı sağlamaz.

| Canlı işlem | Doğrulanan sonuç |
|---|---|
| Hesap ve rol | Hedef araması, aktif admin ve kendi hesabını silme engeli aynı hesabı doğruladı. Sadece etki önizlemesi açılıp kapatıldı. Son okumada aynı Owner/admin ve giriş erişimi ile 9 native kullanıcı vardı. 0 hesap oluşturuldu veya silindi. |
| Profil | Açık → koyu kaydının ilk yanıtı belirsizdi. Durum sorgusu kaydı doğruladı. Yeniden açılışta Koyu okundu. Açık tema geri kaydedilip yeniden açılışta İngilizce ve Admin Panel erişimiyle birlikte doğrulandı. |
| DB CRUD | Base44 Data yönetiminde yalnız bu sahibin boş UserPatternSummary kapsamına tek sentetik, kategorisiz legacy özet eklendi. Okuma → güncelleme → aynı satırı yeniden açıp okuma → Move to Trash uygulandı. İki bağımsız okumada 0 aktif satır kaldı. Platformun Recently deleted kurtarma alanı geçerli. Bu, yönetim CRUD kanıtıdır. |
| Calendar | Ürün UI’ından tek yeni işlem başlatıldı. Salt okunur sorgular ve açıkça aynı işlemle devam denemeleri kesin başarı vermedi. İlgili sahipte üç eski APPLIED makbuzu, sıfır PENDING ve deneme tarihine ait sıfır yeni dönem kaydı okundu. Yeniden açılan ürün Calendar’da tarih hâlâ seçilip kaydedilebilirdi. Yeni bir dönem oluşmadığı için canlı taşıma/silme yürütülmedi. |
| Hata sınırı | Bir Calendar isteği snapshot aşamasına toplam 14.307 ms, yedi okuma ve bir retry ile ulaştı. Başka bir istekte yanıt doğrulama aşamasına 1.711 ms ve 33 okuma ile gelindi. Bu log kesiti deneme yazmasının kesin HTTP hata kodunu vermedi. Eski 429/500 olayları ile ortak neden kurulmadı. |

Hesap kişisel verileri, tarihler, giriş anahtarları ve ham sunucu hataları kayda eklenmedi. Yalnız hedefli işlemler ve izinli teşhis alanları [hosted kaydında](core-audit-094/hosted.json) tutuldu.

## Health, kalite ve yayın

Son teslim ağacında Chromium ve WebKit tam Foundation koşuları ayrı ayrı **840/840 PASS** verdi. İki motorda da 0 başarısız test ve 0 sayfa hatası vardı. Gerçek App/route testleri onboarding, Terms, Home, Calendar, Pattern, You, privacy, admin, mobil geri dönüş ve 085 simülasyonunu çalıştırdı. npm ci, npm ls, typecheck, lint, build, Repo Health, build-history ve performans kapıları geçti. Dev bağımlılıklarını da içeren npm audit 0 bilinen açık bildirdi.

HC-093.0 toplam 188 case içeriyor. 0 eklendi, 15 mevcut case’in gereksinimi, testi veya kanıtı güncellendi, 0 kaldırıldı. 162 uygulama içi, 12 yerel, 14 harici case ayrı tutuldu. İki motorun sentetik Health koşusunda 149 PASS ve hosted önkoşulu gerektiren 13 BLOCKED var. [188 case ve 564 yardımcı test/predicate için tekil eşleme](core-audit-094/health-inventory.json). Koşulan komutlar, önceki başarısız denemeler ve son kalite sonuçları [execution](core-audit-094/execution.json) içinde.

1. Yayın sahibi, Test’i inceleyip main’e aldıktan sonra var olan şema envanterini doğrular. 094 için şema değişikliği yoktur.
2. Aynı revizyondaki backend girişleri ve shared kodlarını birlikte senkronize eder. Değişen shared koda ulaşan girişler accountPrivacy, adminTestTools, applicationSession, calendar, contentLibrary, dailyMessage, domainAccess, internalHealth, notificationSchedule, onboarding, pattern, termsAcceptance, validateContentArtifacts ve you. Bildirim işini etkinleştirmez.
3. Eşleşen frontend’i yayımlar ve Build & Environment’da 094 / HC-093.0, Calendar’da calendar-readback/094 değerini kontrol eder. Ardından aynı izinli hesapta yeni, açıkça seçilmiş test kaydını ekle → oku → taşı → oku → sil → yokluğu doğrula. Belirsiz yanıtta özgün action ID ile durum sorgular. Önceki kayıtları ve makbuzları korur.
4. Fiziksel Android/iOS’ta wrapper geri hareketi, klavye/safe-area, kilit ekranından dönüş ve dış tarayıcı OAuth dönüşü kontrol edilir. Ayrı normal kullanıcıyla negatif roller/doğrudan erişim, admin oturumunun sağlayamadığı kabul kanıtını tamamlar. Canlı Full Health ve Security scan yayın sahibinin akışındadır.
5. Geri dönüş gerekirse 093’ün uyumlu backend/shared ve frontend çifti kullanılır. Native ID’lere, içeriklere veya geçmiş kayıtlara geri alma yazması gerekmez.
