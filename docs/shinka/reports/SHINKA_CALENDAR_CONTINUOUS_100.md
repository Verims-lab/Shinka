# Calendar 099 yayın kabulü ve 100 ardışık kullanım testi

## Yayımlanmış kabul · 30 Kasım 2026

Build ekranı PUBLISHED, Buildmarker-099 ve HC-098.0 gösterdi. Çalışan Calendar işlevinin Base44 günlüğünde `calendar-readback/099` görüldü. İşlevin salt okunur çağrılarından birinin request ID’si `ede45579-3cf7-4d77-a521-5f5e124cf43f` idi.

| Uygulamada yapılan işlem | Bağımsız doğrulama |
| --- | --- |
| Bekleme bittikten sonra **Check status → Continue the same change** | `485fbe08-3f83-4cb3-b038-41a1b9580aca` taşıma makbuzu APPLIED oldu. Makbuzun dönem ID’si `6b0d302ec0b10088e0a4c9f3`. 26 Kasım’da sıfır, 27 Kasım’da bir dönem vardı. |
| Yeniden açılış ve yalnız 27 Kasım test döneminin arayüzden silinmesi | `e17b4c7c-7fc9-4725-b161-4282e73f74c1` silme makbuzu aynı dönem ID’siyle APPLIED oldu. |
| Silme sonrası yeni okuma | Yeniden açılan Calendar, 26 ve 27 Kasım’ı yalnız tahmini gün olarak gösterdi. Base44 dönem tablosunun hesaba göre filtrelenmiş güncel okumasında yalnız önceden bulunan dönem kaldı. Test kaydı sıfır. |

Silme seçimindeki dönem ID’si yeniden açılan Calendar’ın güncel okumasından geldi. Bu seçimle oluşan silme makbuzundaki ID, taşıma makbuzundaki ID ile eşleşti. Dönem tablosu ayrıca iki tarihteki kayıt sayısını doğruladı.

İlk durum sorgusu bekleme gösterdi ve sonucu doğrulayamadı. Bekleme sonrasındaki açık sorgu devam düğmesini açtı. Uygulama taşımayı ve silmeyi doğruladı. İki sayfa yenilemesinde ilk açılış `ONBOARDING_OPERATION_FAILED` gösterdi. Her ikisinde de uygulamadaki Tekrar dene ile Calendar yeniden açıldı. Bu açılış hatasının HTTP durumu ve alt nedeni belirlenemedi. Önceki yayımlardaki HTTP 429 kanıtı kendi teslim kaydında korunuyor.

## Yerel SDK deneyi

Aynı sürümdeki gerçek istemci, Calendar controller, backend girişleri ve native yetki kontrolleri, sentetik kayıtları sunan yerel HTTP sağlayıcısına bağlandı. 099 kaynak commit’i `740c324`. Backend tarafından kullanılan SDK 0.8.54. Her akışta sayaç açılıştan önce başlar ve bütün eylemler, dönem okumaları ve tekrar denemeler boyunca korunur. Sonuç okumasında yeni Calendar controller’ı kurulur. Mevcut uygulama oturumu korunur.

Aşağıdaki sayılar birer ölçümde sağlayıcıya ulaşan **tüm fiziksel HTTP denemeleridir**. Auth okumaları ve reddedilen istekler dahildir. Kota modeli, kayan 60 saniyede 120 service-role isteği ve en fazla dört eşzamanlı çağrı kabul eder. **120 bir test varsayımıdır.** Gerçek Base44 limiti, kota anahtarı ve pencere süresi doğrulanmadı. Modellemede yanıtlar 25 ms sürer. Bekleme yalnız bildirilen Retry-After süresinden gelir. Sayaç sınırında paralel okumaların sırası ölçümler arasında küçük farklar üretebilir.

| Arka plan ve akış | 099 toplam → 100 toplam | Calendar HTTP 429, 099 → 100 |
| --- | ---: | ---: |
| Gerçek applicationSession, onboarding hydrate ve pasif kontrollerle bekleyen taşımaya devam → oku → sil → yokluğu oku | 567 → 464 | 4 → 3 |
| Aynı koşullarda yeni kayıt ekle → oku → taşı → oku → sil → yokluğu oku | 769 → 637 | 5 → 4 |
| Ayrı stres deneyi, aynı pencerede 20 ek SDK okumasıyla bekleyen taşıma ve silme | 458 → 422 | 3 → 3 |
| Aynı 20 ek okumayla yeni kayıt ekleme, taşıma ve silme | 682 → 583 | 5 → 4 |

100’ün uygulama akışında ilk yol 37 auth + 422 entity okuması + 5 yazma, ikinci yol 51 auth + 577 entity okuması + 9 yazma kullandı. Her iki yolda eski dönem, geçmiş makbuzlar ve taşınan native ID doğrulandı. Her yazma niyeti tek APPLIED makbuzla sonuçlandı. Hiçbir bekleme süresinin bitişi yazma göndermedi. [Adım adım gerçek uygulama istekleri](calendar-rolling-100/app-physical-calls.json) · [Ek yük deneyi](calendar-rolling-100/physical-calls.json)

099’da yavaş açılış tamamlanır tamamlanmaz gelen odak olayı, ayı yeniden okumak için 35–36 fiziksel çağrı üretebiliyordu. 100’de aynı ay için pasif yenilemenin bir saniyelik aralığı son okumanın bitişinden ölçülüyor. Açık kullanıcı yenilemesi kullanılabilir. Sunucunun bekleme süresi, eldeki görünümden başlatılan yeni değişikliklere de uygulanıyor. PENDING veya doğrulanmış, değişmemiş ABSENT durumu için kullanıcı aynı niyete açıkça devam edebiliyor. Tam ay okuması iki dönem/ayar gözlemi ile son güncel sahiplik, onam ve erişim kontrolünü koruyor. 099 istemcileri ABSENT için önceki tam yanıt biçimini alıyor.

## Yerel yürütme

| Kontrol | Sonuç |
| --- | --- |
| Filtresiz Foundation | Chromium 852/852 ve WebKit 852/852. Her motorda 0 sayfa hatası. |
| Son uyumluluk ve arayüz değişiklikleri | Her motorda RC07, RC27, RC31 ve RC32 geçti. Calendar recovery arayüz matrisi her motorda 20/20 geçti. TR/EN silme penceresinde pasif okumanın 11 saniyelik 429 beklemesi boyunca ve süre dolduğu anda yazma sayısı sıfırdı. |
| Paylaşılan erişim ve backend | Gerçek native girişlerinin sentetik yürütmesi ve AR01–AR08 geçti. RC29 ve RC33, backend SDK 0.8.54 ve proje kilidindeki 0.8.64 ile geçti. Kayıp yanıt, yarım yazma, değişen sahip/onam ve rakip makbuz regresyonları geçti. |
| Kalite | Typecheck, lint, production build, temiz bağımlılık kurulumu ve ağaç doğrulaması geçti. Bağımlılık taramasında bilinen açık 0. Repo Health 19/19, aktif 096–100 paket geçmişi doğrulandı. |
| Performans | 9 rota, 27 yerel örnek. Başlangıç JS 150.452 / 165.000, CSS 13.194 / 16.000 gzip bayt. |
| Health | HC-099.0 içinde 188 vaka. Eklenen 0, güncellenen 3 (H08-004, H08-007, H13-015), silinen 0. Hosted Full Health ve Security scan çalıştırılmadı. |

[Tam yürütmenin özeti](calendar-rolling-100/execution.json) · [RC33 çalıştırma komutları](calendar-rolling-100/README.md)

## Yayın sırası

Test’teki Buildmarker-100 / HC-099.0 için yayın sahibi main’e alır, aynı commit’ten `calendar` ve `internalHealth` işlevlerini shared bağımlılıklarıyla senkronize eder, ardından frontend’i yayımlar. Yeni Calendar işlevi `calendar-readback/100` bildirir. 099’da tamamlanan makbuzlar yayından sonra tekrar çalıştırılmamalıdır.
