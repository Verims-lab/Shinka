# 100 ve 101 yayımlanmış açılış ölçümleri

## 101 yayımlanmış kabulü · 30 Kasım 2026

İlk denemede dokuz açılıştan sekizi tamamlandı. Yeni alt aşama tanısı, bekleme sonrası açık Retry ve tamamlanmış hesabın doğru ekrana dönmesi yayımlanmış uygulamada doğrulandı. Aralıklı açılış sorunu devam ediyor.

Build ekranında PUBLISHED, Buildmarker-101 ve HC-100.0 görüldü. Calendar HTTP 200 yanıtının sürüm başlığı `calendar-readback/100` idi. Base44 Version History, 101 commit başlığını Current Live olarak gösterdi. Main’deki `ea9cf1a` ile Test teslimi `1062b18` aynı frontend ve backend kaynaklarını içeriyor. Base44 Code görünümünde applicationSession içinde `sessionPrivacy`, onboardingOperations içinde `SHINKA_HYDRATE_FAILURE`, termsAcceptance içinde `readBackoff` bulundu. Aşağıdaki gerçek hydrate yanıtı yeni shared kodun çalıştığını da doğruladı. Başarılı session ve Terms yanıtlarında tekil worker sürüm özeti bulunmuyor.

### Aynı hesaptaki dokuz tam açılış

Önceki macOS Chrome profili, doğrulanmış aynı native hesap, ürün dili EN, normal HTTP önbelleği, hız kısıtlaması kapalı. Adres çubuğunda Enter ile başlayıp gereken HTTP yanıtlarının tamamlanmasını ve aynı içeriğin erişilebilirlik ağacına gelmesini bekledik. Bu turda DevTools responsive görünümü 1032 × 1376 idi. 100 kaydında boyut belirtilmemişti. Ölçüm sırasındaki ekran ve ağ gözlemleri uygulamaya ek sorgu göndermedi. Tablo başarılı ilk açılışların medyanını karşılaştırıyor.

| Ekran | 100 medyan | 101’de üç ilk deneme | 101 medyan | 101 − 100 | Ürün işlevleri |
| --- | ---: | --- | ---: | ---: | --- |
| Home | 4,489 sn | 4,247 · 4,104 · 4,048 sn | 4,104 sn | −0,385 sn | Her açılışta 3 |
| Calendar | 4,979 sn | 6,577 · 6,100 sn · hydrate 429 | 6,339 sn (2 başarılı) | +1,360 sn | Başarılı açılışta 3, başarısız açılışta 2 |
| Pattern | 4,621 sn | 4,776 · 4,406 · 4,316 sn | 4,406 sn | −0,215 sn | Her açılışta 4 |

Calendar işlevi başarılı iki açılışta 3,91 ve 3,01 sn sürdü. 100’de üç gözlem 1,78–2,08 sn aralığındaydı. Üçüncü açılış Calendar işlevine ulaşmadan durdu. Önceki sürümün Calendar medyanı üç başarılı örneğe dayanıyor. Küçük örneklem, süre farkını tek başına 101’e bağlamak için yetersiz.

Pattern 66,968 sn arka planda kaldı. Öne dönüşten sonraki ilk gözlemde, 2,735 sn içinde, güncel iki panel ile üç başarılı yanıt birlikte görüldü. Oturum isteği 888 ms, Pattern okumaları 1,95 ve 2,08 sn sürdü. 100’de 61,625 sn arka plan sonrasında üç yanıtın ilk gözlemi 3,446 sn idi. Bunlar ilk gözlem üst sınırlarıdır.

### 429 ve toparlanma

15.22.12 Türkiye saatiyle başlayan Calendar açılışında `applicationSession` 563 ms’de HTTP 200 döndü. `onboarding/hydrate` için dış ve iç durum HTTP 429, güvenli kodlar `ONBOARDING_OPERATION_FAILED` ve `RATE_LIMITED` idi. Reddedilen okuma `ONBOARDING_PREFERENCES_READ` (UserPreferences), alt aşama 50 ms, ağ süresi 922 ms. İstek kimliği `6434e865-b2fd-4bd7-92d7-4c3941fb6349`, platform kimliği `7e931e3c-b5bc-46af-90c3-2fe83bcaa906`. `Retry-After: 1` ile gövdedeki 1000 ms eşleşti.

Bekleme geçtikten sonra tek açık Retry ile hydrate 878 ms, Calendar okuması 2,07 sn sürdü. Güncel tablo ve açıklamaları Retry’dan 3,907 sn sonra görüldü. Arada otomatik hydrate tekrarı, yanlış yeni kullanıcı adımı veya Calendar yazması gözlenmedi. Kaynak ve SDK kaydında her hydrate girişinde bir zorunlu tercih okuması var. Sağlayıcının kota anahtarı, bu okumanın hangi trafiğe karşı sınıra ulaştığı ve 100’deki genel 429’un aynı entity’ye ait olup olmadığı açık. Bu kabul turunda uygulama kodu ve 188 Health case’i korunmuştur. [Tekil ölçümler ve ağ kanıtı](startup-101/published-101.json)

## 100 açılış hatasının yayımlanmış kanıtı · 30 Kasım 2026

Shinka Build ekranı PUBLISHED, Buildmarker-100 ve HC-099.0 gösterdi. Normal Calendar okuması HTTP 200 ve `X-Shinka-Calendar-Version: calendar-readback/100` döndürdü. 099’da bağımsız okumayla doğrulanan taşıma ve silme kabulü kapalı kaldı. [099 kabul kaydı](SHINKA_CALENDAR_CONTINUOUS_100.md)

**Açılış hatası yeniden oluştu.** 14.28.42 Türkiye saatiyle başlatılan Home açılışında `applicationSession` 645 ms’de HTTP 200 döndü. Ardından `onboarding/hydrate` 560 ms’de HTTP 500 ve `ONBOARDING_OPERATION_FAILED` döndürdü. İç tanı HTTP 429, `RATE_LIMITED`, `ONBOARDING_HYDRATE`, 288 ms ve istek kimliği `a26ed8ac-5753-429b-81da-2bda9c0fd8c5` idi. Platform yanıt kimliği `fb11707a-a525-496e-8068-7b2b1edc08a5`. Yayımlanmış yanıtta Retry-After görülmedi. Açılış 2,118 saniyede hata ekranına ulaştı. Tek açık Retry tamamlanmış hesabın Home içeriğini 4,042 saniyede geri getirdi.

Base44 Monitoring aynı saniyede onboarding 500 ve ayrı bir Pattern 503 kaydetti. Olaylar, reddedilen entity veya ortak bir kota anahtarı vermedi. Hatalı örnekten önce yapılan üç hazırlık açılışı da gerçek uygulama yükü oluşturdu. Önceki iki açılışın kesin nedeni, bu 429’un hangi entity okumasına ait olduğu ve Calendar ile ortak kota kullanılıp kullanılmadığı açık kaldı.

## 100 yayımlanmış performans ölçümü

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

Her iki tarayıcıda Foundation 853/853 geçti. Sayfa hatası sıfır, yerelde yürütülen Health satırları 104/104. Son düzeltmelerden sonra her motorda ayrıca 12/12 odaklı regresyon, 86/86 Terms ve 36/36 giriş senaryosu geçti. Gerçek bfcache dönüşü gözlenmedi. Typecheck, lint, build, Repo Health (19), son beş paket ve 9 rota × 3 örneklik performans kapıları geçti. HC-100.0 içinde beş mevcut case güncellendi, ekleme ve silme sıfır. Bu yerel teslim sırasında karşılaştırma için yalnızca yayımlanmış 100 ölçümleri mevcuttu.

Test dalı 359152c üzerinden ilerledi. Main 90d301e’deki paket ve lock dosyalarında bulunan Vite eklentisi güncellemesi main’de korunuyor. Eşitleme ve yayın kullanıcıya ait.

101 için teslim edilen yayın sırası, ortak backend koduyla applicationSession, onboarding ve termsAcceptance güncellemesinin ardından frontend yayınıydı. Kullanıcı bu yayını tamamladı. Calendar sözleşmesi calendar-readback/100 olarak korundu.
