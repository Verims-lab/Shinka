# 098 — Calendar taşımasında HTTP 429

**Test teslimi:** Buildmarker-098 / HC-097.0 · 30 Kasım 2026

## Yayımlanmış 097 kontrolü

Shinka’nın Build ekranında **PUBLISHED · Buildmarker-097 / HC-096.0** görüldü. Kayıtlı `4cb1db56-6a2d-46e5-a655-e6db5b18a3c1` Health raporundaki H02-006 yürütüldü ve PASS verdi. `badResolved`, `badOpen` ve `undocumented` listelerinin üçü de boştu. Doğrulamada mevcut rapor okundu. Daha önce kabul edilen içerik ve Ay sonucu [097 tesliminde](SHINKA_PUBLISHED_ACCEPTANCE_097.md) kayıtlıdır.

| Calendar işlemi | Yayımlanmış uygulamadaki sonuç |
| --- | --- |
| Durum sorgusu | Uygulamada **Check status** özgün `485fbe08-3f83-4cb3-b038-41a1b9580aca` taşımasının PENDING olduğunu doğruladı. |
| Devam | Aynı makbuz için **Continue the same change** bir kez kullanıldı. 30 Kasım 09:14:58 UTC’de `618b3098b9694259a591361d4c6f39cc` platform çağrısı HTTP 429 döndürdü. Uygulama bekleme durumuna geçti ve denemeler durduruldu. |
| Taşıma sonrası okuma | Makbuz PENDING kaldı. Native test dönemi `6b0d302ec0b10088e0a4c9f3` kaynak tarihte tek kayıttı. Hedef tarihte sıfır kayıt vardı. Hesabın önceki dönemi de yerindeydi. |
| Silme | **NOT_RUN**. Taşıma doğrulanmadığı için silme başlatılmadı. Bir test dönemi kaldı. |

## Kota ve okuma sayıları

Base44 Monitoring’de 30 Kasım 2026 12.14 (İstanbul) dakikasının tüm sayfaları okundu. **163 olay** vardı. Bunların 140’ı servis hesabından entity sorgusu, 11’i servis hesabından User sorgusu, ikisi başka oturumdan entity sorgusu, sekizi işlev çağrısı ve ikisi diğer platform olaylarıydı. Üç Calendar işlev çağrısının HTTP sonuçları sırayla 200, 200 ve 429 oldu. Aynı dakikada başka işlevler de çalıştı. Bu sayım platformun olay günlüğünü kapsıyor. Her olayın hangi çağrıya veya kota sayacına yazıldığı bu listede belirtilmiyor.

Calendar’ın yayımlanmış bir durum okuması `aa82e83e-773f-4df2-abd4-72ceb1b0bf03`, 2.099 ms içinde 45 fiziksel okuma ve sıfır yazma bildirdi. 097’deki başarısız Continue çağrısının 429 sonucu Monitoring’de doğrulandı. İşlev logunda o çağrı için başarısız entity ve metot çifti görünmedi. Önceki 096 çağrısının `CALENDAR_PREFLIGHT` kanıtı kendi sürümünde kayıtlıdır. Base44, backend yönetici erişimli çağrıların uygulama genelinde ortak dakika kotasını kullandığını belgeliyor. Shinka’nın sayısal kotası ve bu çağrıdaki tam doluluk oranı ölçülemedi. [Base44 istek limitleri](https://docs.base44.com/Performance-and-SEO/App-performance)

| Aynı PENDING taşıma, yerel native SDK fixture’ı | 097 fiziksel okuma | 098 fiziksel okuma | 098 yazma |
| --- | ---: | ---: | ---: |
| Check | 45 | 41 (39 entity + 2 kimlik okuması) | 0 |
| Continue | 176 | 158 (145 entity + 13 kimlik okuması) | 2 (dönem ve aynı makbuz) |

İki bağımsız dönem okuması arasında aynı kullanıcı, profil, gizlilik ve silme durumunu arka arkaya okuyan sorgular birleştirildi. İkinci okumadan önce onam tekrar doğrulanıyor. Rakip makbuz ve revizyon geçmişi tek sınırlı sorguda okunuyor. Geçerli istemci saat dilimi geldiğinde tek başına tarih doğrulamak için tercihler yeniden okunmuyor. İki yazmanın sahiplik ve yaşam döngüsü kontrolleri, dönem ID’si, makbuz doğrulaması ve yazma sonrası okuma korunuyor.

097’de iki eşzamanlı SDK okuması 429 döndürdüğünde birinin 11 saniyelik bekleme talebine rağmen diğeri 500 ms’de yeniden gönderilebiliyordu. 098’de aynı backend isteğindeki okumalar bildirilen en uzun beklemeyi ve mevcut süre bütçesini birlikte uygular. Bekleme sırasında yeni yazma sıraya alınmaz. Sunucunun son hata satırı, tek bir istek kimliği altında okuma/yazma sayaçlarını ve gözlemlenmiş ilk altı SDK hatasının güvenli entity, metot, aşama ve HTTP bilgilerini taşır. Bu alanlar sunucuda kalır.

## Yerel yürütme

Chromium ve WebKit’in her birinde 85/85 Takvim regresyonu ve 70/70 uygulama arayüzü senaryosu geçti. Sayfa hatası sıfırdı. Son hata kaydı ve HTTP sınıflandırması eklendikten sonra OD01 ve RC17–RC24 her motorda yeniden çalıştırıldı ve 9/9 geçti. RC19, gerçek 401, ham 503 ve yaşam döngüsü katmanından gelen doğrulanmış alt 429’u ayırt etti. RC28’de okuma sırasında onamın geri çekilmesi sağlık verisinin döndürülmesini engelledi. Başka bir PENDING makbuz bulunduğunda taşıma hiç yazma yapmadı.

Typecheck, lint, build, Repo Health (19/19), bağımlılık ve aktif beş paket kontrolleri geçti. Yerel performans kontrolünde dokuz rota üçer kez açıldı. Yerel SDK ölçümleri yayımlanmış bir taşıma sonucu sağlamaz.

## Health ve yayın

HC-097.0, mevcut H08-004 kapsamında aynı makbuzla taşıma, native okuma sayısı, çakışan işlemler ve aynı istek içindeki 429 bekleme sürelerini sınar. RC28 okuma sayısını ölçer. RC19/RC23 eşzamanlı okumalarda farklı bekleme sürelerinin geliş sırasını ve süre bütçesi dolduğunda gönderimin durmasını sınar. Katalogda 188 vaka var. Bir vaka güncellendi, eklenen ve çıkarılan vaka sayısı sıfır.

Yayın sahibi Test commit’ini main’e aldıktan sonra değişen shared kodla `calendar` ve `internalHealth` işlevlerini eşitler, ardından aynı commit’in frontend’ini yayımlar. Calendar’da aynı makbuz **Check status** ile okunur. Durum PENDING ise bekleme dolunca bir kez **Continue the same change** kullanılır. Taşıma APPLIED olduğunda aynı native ID’nin yeni tarihte tek kayıt olduğu ve eski tarihte kayıt kalmadığı doğrulanır. Ardından yalnız bu test dönemi uygulamadan silinir ve yeniden açılışta yokluğu okunur. Yeniden 429 görülürse istek ve aşama kaydedilir.
