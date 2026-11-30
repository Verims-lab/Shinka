# 099 — Calendar taşıma makbuzu ve sorgu bütçesi

**Test sürümü** Buildmarker-099 / HC-098.0. Son doğrulanmış yayın 097 / HC-096.0. Karşılaştırmanın başlangıcı 098 commit’i `f6a68d7`.

## Sorgular nerede çoğalıyordu?

098’de bir kimlik kontrolü SDK’da beş okuma başlatıyordu. Bunlar oturum, güncel native User, gizlilik isteği, lifecycle operasyonu ve güncel Terms kabulüydü. Genel yazma yolu kendi verisini değiştiren Calendar kullanıcısını hem işlemi yapan hem hedef hesap olarak tekrar kontrol ediyordu. Tek fiziksel yazmanın iki tarafında toplam 24 yetki okuması vardı. Dönem geçmişi ve ayarlar da ilk gözlem, yazma öncesi kontrol ve sonuç doğrulaması için tekrar tekrar tam okunuyordu. Kullanıcının açık Check isteği ay görünümünü de hesaplıyordu.

099’da her istek kendi native User ID’sine bağlı. Her fiziksel yazmanın öncesinde ve sonrasında kimlik, native User, gizlilik, lifecycle ve Terms yeniden okunuyor. Aynı istek sahibini ayrıca hedef hesap olarak okumak gerekmiyor. Bu iki kontrol toplam 10 fiziksel okuma yapıyor. Yazma anındaki ayrı gizlilik kontrolü, Terms okunurken açılmış bir silme veya onam geri çekme isteğini de yakalıyor. Sağlık verisinin ayrı kontrolleri ACTIVE profil, güncel onam, buna karşılık gelen olay ve açık silme işini kapsıyor. Makbuzun sonucu, önceki revizyon ve değişmeyen dönem ID’si ile karşılaştırılıyor. Çakışan makbuzlar işlemi durduruyor.

PENDING Check, kullanıcıya ait dönemler ve ayarlardan makbuzun beklediği revizyonu doğruluyor ve ay görünümünü yeniden hesaplamadan durumunu döndürüyor. İstemci ekranda incelenen ayı koruyor. Ekleme, taşıma ve silmenin sonucu bağımsız dönem okumalarıyla ve aynı makbuzun son haliyle doğrulanıyor. Onay veya yanıt kaybı sonrasında yalnız kullanıcı aynı işleme devam edebiliyor. Çok satırlı transaction veya kilit garantisi bulunmuyor.

## Aynı koşullarda fiziksel çağrılar

Arşivlenmiş 098 ve 099 için gerçek backend SDK’sı 0.8.54, üretim istemci/controller ve backend kodu, yerel HTTP sağlayıcısı ve sentetik kayıtlar kullanıldı. Her fiziksel SDK denemesi sağlayıcıya ulaşan HTTP isteğiyle eşleştirildi. Her hücrede **okuma / yazma** sayısı yer alıyor. Okuma sayısına ham `auth.me` dahildir.

| Mantıksal işlem | 098 | 099 | 099 okumaları: auth + entity |
| --- | ---: | ---: | ---: |
| PENDING Check | 41 / 0 | 23 / 0 | 2 + 21 |
| Ekle | 184 / 3 | 104 / 3 | 8 + 96 |
| Taşı | 184 / 3 | 104 / 3 | 8 + 96 |
| Sil | 184 / 3 | 104 / 3 | 8 + 96 |
| Aynı PENDING taşımaya devam | 158 / 2 | 79 / 2 | 6 + 73 |
| APPLIED Check | 40 / 0 | 35 / 0 | 2 + 33 |

Üç yazma makbuz oluşturma, dönem değişikliği ve makbuzun APPLIED güncellemesidir. Mevcut PENDING makbuzunda yalnız son ikisi gerekir. Bunlar önceden onamlı hesap, geçerli açık saat dilimi ve tek sayfalık geçmiş için ölçüldü. Daha uzun geçmiş sayfaları, eski makbuz zincirleri, ilk onam ve gerçek 429 yeniden okumaları ek maliyet getirebilir. [Aşama, çağıran katman, entity ve metot başına ölçümler](calendar-quota-099/physical-calls.json)

### Paylaşılan kota deneyi

Önceden belirlenen varsayım, kayan 60 saniyede en fazla 120 servis rolü isteği, aynı anda en fazla dört servis çağrısı ve aynı pencerede başka bir ekranın 20 gerçek SDK okumasıydı. Oturumun `auth.me` çağrıları ayrıca sayıldı. PENDING karşılaştırması yeniden açılış okuması bittikten sonra başladı. Ekleme, taşıma ve silme ayrı pencerelerde, her birine 20 başka ekran okuması eklenerek çalıştı.

- 098’de Check başarılı oldu. Aynı makbuzla Continue, yerel sağlayıcıda `UserPrivacyRequest.filter` için HTTP 429 aldı. Bildirilen bekleme 60 saniyeydi. 099’da aynı senaryo Check ve Continue için 200/200 verdi. Dönem aynı native ID ile hedefte tekti, özgün makbuz APPLIED oldu ve önceki dönem korundu.
- 099’un Check ve Continue çifti 20 diğer okuma dahil **116/120**, her normal ekleme/taşıma/silme **119/120** servis çağrısı kullandı. Eşzamanlı düğme ve arka plan yenileme olaylarında istemci bir Check ve bir Continue gönderdi.
- 119 servis çağrısıyla doldurulan pencerede Check 429 aldı. 59.999 ms’de istek çıkmadı. 60 saniye dolduğunda otomatik yazma başlamadı. Kullanıcının aynı makbuza ilişkin sonraki açık Check ve Continue işlemleri tamamlandı. Ayrı bir saniyelik bekleme deneyinde backend tek salt okunur sorguyu yeniden denedi.
- Yanıtı kaybolmuş APPLIED işleminde Check ve aynı işlemin yeniden gönderilmesi sıfır yazma yaptı. Yalnız dönem taşınmışken PENDING kalan makbuz bir makbuz yazmasıyla tamamlandı. Hesap değişimi, onam geri çekme, silme isteği veya rakip makbuz testlerinde dönem yazması gerçekleşmedi. [Deneyi yeniden çalıştırma](calendar-quota-099/README.md)

## Yerel yürütme ve Health

| Kontrol | Sonuç |
| --- | --- |
| Chromium | 192/192 ilgili Foundation regresyonu ve 70/70 uygulama arayüzü senaryosu geçti. Sayfa hatası 0. |
| WebKit | 192/192 ilgili Foundation regresyonu ve 70/70 uygulama arayüzü senaryosu geçti. Sayfa hatası 0. |
| Backend | Gerçek native giriş modülleri ve AR01–AR08 sentetik güvenlik kontrolleri geçti. RC29, backend’de sabitlenmiş 0.8.54 ve proje kilidindeki 0.8.64 SDK ile geçti. |
| Kalite | Typecheck, lint, production build, Repo Health 19/19, aktif son beş paket ve bağımlılık ağacı geçti. npm güvenlik kontrolü 0 bilinen açık bildirdi. |
| Performans | Yerel dokuz rota ve paket bütçesi geçti. Başlangıç JS 150.450 / 165.000, CSS 13.194 / 16.000 gzip bayt. |
| HC-098.0 | 188 vaka. Dört mevcut vaka güncellendi: H04-007, H08-004, H08-007, H12-027. Eklenen 0, silinen 0. |

Arayüz senaryoları gerçek App üzerinde izole SDK ile ekleme, yeniden okuma, aynı ID ile taşıma, silme, kayıp yanıt, Check/Continue ve sekmeye dönüşü kapsadı. Normal onam kanıtı eksik olduğunda makbuzdaki eski tarih ve dönem ID’si gösterilmiyor. Yarım ilk onam için tek bir açık ekleme niyeti ve gerçekten eksik onam olayı doğrulanıyor. CW03, Terms kontrolü sırasında profil, onam, silme işi veya gizlilik isteğinin değiştiği 10 durumda yazma sınırını sınadı.

Ara yürütmede eski D22 denetimi yeni korumalı create çağrılarını sayamadı. Denetim, gerçek çağrı noktalarını ve onaysız hedefi reddeden negatif örnekleri kapsayacak şekilde güncellendi; iki motorda son koşu geçti. Önceden onaylanan içerik, Ay ve H02-006 sonuçlarının yayımlanmış kanıtı 097 ve 098 kayıtlarında duruyor.

## Yayımlanmış kabul

097’de özgün taşıma `485fbe08-3f83-4cb3-b038-41a1b9580aca` için Continue çağrısı `618b3098b9694259a591361d4c6f39cc` HTTP 429 döndürdü. Test dönemi `6b0d302ec0b10088e0a4c9f3` eski tarihte bir, hedef tarihte sıfır kayıttı. Önceki dönem yerindeydi. Silme **NOT_RUN**. Aynı dakikadaki 151 servis hesabı olayı birden fazla işlevi içeriyordu. Başarısız fiziksel sorgu ve Shinka’ya uygulanan kota eşiği bilinmiyor. [097 gözlemi ve 098 yerel karşılaştırması](SHINKA_CALENDAR_QUOTA_098.md)

Yayın sahibi Test’i main’e aldıktan sonra aynı commit’ten `calendar` ve Health katalog sürümünü kullanan `internalHealth` işlevlerini shared kodlarıyla eşitler, ardından frontend’i yayımlar. Build ekranında 099 / HC-098.0 ve Calendar yanıtında `X-Shinka-Calendar-Version: calendar-readback/099` doğrulanır.

1. Sariverim hesabında aynı makbuz için **Check status** kullanılır. PENDING ise bildirilen bekleme dolunca **Continue the same change** bir kez kullanılır.
2. APPLIED görülünce Calendar yeniden açılır. Aynı native ID hedef tarihte bir kez bulunmalı ve eski tarihte kayıt kalmamalı.
3. Yalnız taşınan test dönemi arayüzden silinir. Yeniden açılışta test döneminin yokluğu ve önceki dönemin korunduğu doğrulanır.

Yeni bir 429’da denemeler durdurulur. Base44 desteğinden, Calendar’ın request ID’si ve platform invocation ID’si için ilk reddedilen entity/metot, kota anahtarının kapsamı, pencere, limit ve o sıradaki kullanım istenir. Daha önce kabul edilen H02-006, içerik ve Ay sonuçları korunur.

30 Kasım yayın takibinde özgün taşıma ve test döneminin silinmesi uygulama üzerinden doğrulandı. [099 yayın kabulü ve 100 ardışık kullanım ölçümü](SHINKA_CALENDAR_CONTINUOUS_100.md)
