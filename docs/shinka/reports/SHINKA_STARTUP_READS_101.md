# 100 yayımlanmış açılış ölçümü ve 101 düzeltmesi

## Yayımlanmış kabul · 30 Kasım 2026

Shinka Build ekranı PUBLISHED, Buildmarker-100 ve HC-099.0 gösterdi. Normal Calendar okuması HTTP 200 ve `X-Shinka-Calendar-Version: calendar-readback/100` döndürdü. 099’da bağımsız okumayla doğrulanan taşıma ve silme kabulü kapalı kaldı. [099 kabul kaydı](SHINKA_CALENDAR_CONTINUOUS_100.md)

**Açılış hatası yeniden oluştu.** 14.28.42 Türkiye saatiyle başlatılan Home açılışında `applicationSession` 645 ms’de HTTP 200 döndü. Ardından `onboarding/hydrate` 560 ms’de HTTP 500 ve `ONBOARDING_OPERATION_FAILED` döndürdü. İç tanı HTTP 429, `RATE_LIMITED`, `ONBOARDING_HYDRATE`, 288 ms ve istek kimliği `a26ed8ac-5753-429b-81da-2bda9c0fd8c5` idi. Platform yanıt kimliği `fb11707a-a525-496e-8068-7b2b1edc08a5`. Yayımlanmış yanıtta Retry-After görülmedi. Açılış 2,118 saniyede hata ekranına ulaştı. Tek açık Retry tamamlanmış hesabın Home içeriğini 4,042 saniyede geri getirdi.

Base44 Monitoring aynı saniyede onboarding 500 ve ayrı bir Pattern 503 kaydetti. Olaylar, reddedilen entity veya ortak bir kota anahtarı vermedi. Hatalı örnekten önce yapılan üç hazırlık açılışı da gerçek uygulama yükü oluşturdu. Önceki iki açılışın kesin nedeni, bu 429’un hangi entity okumasına ait olduğu ve Calendar ile ortak kota kullanılıp kullanılmadığı açık kaldı.

## Gerçek kullanıcı gecikmesi

Aynı hesap, masaüstü macOS Chrome, EN, normal tarayıcı önbelleği ve ağ sınırlaması kapalı. Her satırda üç bağımsız tam sayfa açılışı var. Zaman, adres çubuğunda Enter ile başladı. Sonuç için gereken işlevlerin HTTP 200 ile bitmesi ve Home’daki günlük önerinin, Calendar’daki tablo ve açıklamaların ya da Pattern’deki kişisel tema ve güncel Ay evresinin erişilebilirlik ağacında birlikte görünmesi beklendi. Örneklerin son iki gözlemi arasındaki fark 120–205 ms. Medyanlar gözlenen üst sınırdır. Tarayıcı gözlemleri arasında modele dönüş olmadı.

| Ekran | Üç başarılı açılış, sn | Medyan / en yavaş, sn | Açılış başına ürün işlevi | Ürün okumasının ağ süresi |
| --- | --- | --- | ---: | --- |
| Home | 4,489 · 4,350 · 5,153 | 4,489 / 5,153 | 3 | dailyMessage 1,32–2,14 sn |
| Calendar | 4,979 · 5,175 · 4,488 | 4,979 / 5,175 | 3 | calendar 1,78–2,08 sn |
| Pattern | 4,621 · 5,356 · 4,254 | 4,621 / 5,356 | 4 | Paralel iki okumanın yavaşı 1,56–2,00 sn |

Tam açılışta önce oturum, ardından hydrate ve sonra ürün okuması tamamlandı. Dokuz başarılı örnekte oturum 658–999 ms, hydrate 805–1330 ms sürdü. İlk durum göstergesi veya daha önce gösterilmiş içerik bitiş ölçütüne dahil edilmedi. Ölçüm, DevTools Network kayıtları ve ekran ağacını yerelde okudu. Ek bir SDK sorgusu veya sunucu probu göndermedi. Normal sayfa açılışlarına ait örnek ağ dökümlerinde Home ve Calendar için yedi, Pattern için sekiz API isteği görüldü. Ürün işlevlerine ek olarak tarayıcı User/me, public-settings, sayfa günlüğü ve analitik uçlarını çağırdı. Bunların süreleri paralel olabildiğinden işlev süreleriyle toplanmadı.

Ayrı bir normal tarayıcı yenilemesinde Home 4,930 saniyede, üç işlev isteğiyle geldi. Oturum açıkken üründeki sekme geçişleri Home için 2,192 sn / bir, Calendar için 3,275 sn / bir, Pattern için 2,985 sn / iki işlev isteği üretti. Bunlar tekil örneklerdir. Pattern 61,625 saniye arka planda kaldı. Geri dönüşte oturum (745 ms) ve iki Pattern okuması (1,59 ve 1,54 sn) ilk gözlemde, 3,446 saniye içinde bitmişti. İki içerik bölümü doğrulandı. Dönüşte saklanan kartın ilk görünme anı ayrıca yakalanamadı. [Örnek bazında süre, HTTP durumları ve yöntem](startup-101/published-timings.json)

## Test’teki düzeltme

- Oturumun gizlilik sürümü, aynı istek için sahibine göre okunmuş ve erişim kontrolünden geçmiş satırlardan hesaplanıyor. İkinci gizlilik sorgusu kalktı. Hydrate kendi oturum, Terms, gizlilik ve yaşam döngüsü kontrollerini koruyor. Terms sonrasındaki ikinci yaşam döngüsü okumasında silme başladıysa kişisel veri okunmadan işlem duruyor.
- Hydrate başarısız olduğunda güvenli alt aşama, upstream HTTP durumu, ölçülen süre ve istek kimliği korunuyor. Profil, tercih, mevcut günlük atama ve döngü okumaları ayrıştırılabiliyor. Tamamlanmış hesabın doğrulanamayan yanıtı boş onboarding açmıyor. İzin verilen bir profilin tercihi ve günlük tamamlama kanıtı birlikte okunabiliyor.
- İstemci, Base44 SDK’nın gerçek hata zarfını okuyup dış ve iç HTTP durumlarını ayırıyor. Bildirilen beklemeye uyuyor ve göz ardı edilen eski oturum yanıtlarını uygulamıyor. Sürenin dolması işlem başlatmıyor. Terms okuması erişilemez durumdayken ürün kapalı kalıyor. Yalnız tanı kimliğinin değişmesi aynı oturumu yeniden başlatmıyor.
- Yavaş bir Pattern bölümü tamamlanırken odak olayının diğer bölümü tekrar okuttuğu yerelde doğrulandı. CP06’da iki bölüm için toplam çağrı üçten ikiye indi. Tek bir bölümün açık yenilemesi bağımsız çalışıyor.

## Yerel model ve yayın sırası

100’ün RC33 kayan kota modelinde bekleyen taşımayı tamamlayıp silmek **183,975 saniye** ve 464 fiziksel SDK isteği, yeni ekle–taşı–sil akışı **245,900 saniye** ve 637 istek sürdü. Modelde sırasıyla üç ve dört 429 beklemesi vardı. Kayan 60 saniyede 120 istek bu deneyin varsayımıdır. [100’ün özgün ham ölçümü](calendar-rolling-100/app-physical-calls.json)

Tamamlanmış sentetik hesabın başarılı açılışında yerel SDK, 100’de 16, 101’de 15 fiziksel istek ölçtü. `applicationSession` 6 → 5 ve hydrate 10 → 10. İkisinde de yazma sayısı sıfır. İki uç toplamında SDK auth 2, native User 2, yaşam döngüsü operasyonu 3, güncel Terms 2, gizlilik 4 → 3 ve profil/tercih/günlük okuması birer kez. Altı ayrı okumaya 429 enjekte edildi. [SDK karşılaştırması](startup-101/startup-sdk.json) · [Yerel yürütme](startup-101/execution.json)

Her iki tarayıcıda Foundation 853/853 geçti. Sayfa hatası sıfır, yerelde yürütülen Health satırları 104/104. Son düzeltmelerden sonra her motorda ayrıca 12/12 odaklı regresyon, 86/86 Terms ve 36/36 giriş senaryosu geçti. Gerçek bfcache dönüşü gözlenmedi. Typecheck, lint, build, Repo Health (19), son beş paket ve 9 rota × 3 örneklik performans kapıları geçti. HC-100.0 içinde beş mevcut case güncellendi, ekleme ve silme sıfır. Yayın karşılaştırması için yalnızca 100 ölçümleri mevcut.

Test dalı 359152c üzerinden ilerledi. Main 90d301e’deki paket ve lock dosyalarında bulunan Vite eklentisi güncellemesi main’de korunuyor. Eşitleme ve yayın kullanıcıya ait.

Yayın sahibi Test’i main’e alıp Base44’e senkronize eder. Değişen shared kodunu kullanan backend işlevlerini, özellikle applicationSession, onboarding ve termsAcceptance’ı birlikte günceller, sonra 101 / HC-100.0 frontend’ini yayımlar. Mevcut Calendar sözleşmesi calendar-readback/100 olarak kalır. Bir sonraki normal açılışta oturum, hydrate ve görünür içeriği aynı yöntemle karşılaştırabilir. 101’in yayımlanmış gecikmesi ve fiziksel cihaz kabulü henüz ölçülmedi.
