# Paket 3 / Aşama 2 · Buildmarker-127

18 Aralık 2026. Ölçüm, mevcut kayıt akışının gözlemidir; optimizasyon veya veri yükleme değildir. UI, onam/Terms, sahiplik, işlem kimliği, idempotency ve son readback değişmedi. Pattern, Cycle ve Google Play kapsam dışı.

## Calendar

`SHINKA_CALENDAR_MUTATION_METRICS` (şema 1) add/edit için bir özet verir. Aşama süreleri tekdüze saatle ölçülen sunucu duvar süresidir, aynı isimli ziyaretler toplanır. Sıra en fazla SDK okumasından başlar. Kimlik okumaları ve denenen SDK tekrarları dahil; paralel çağrıların süreleri ayrı ayrı toplanmaz. `elapsedMs`, önceki ölçümün toplam duvar süresi; özetin `durationMs` alanı gövde ayrıştırıldıktan itibaren geçen ölçüm süresidir. HTTP yanıtı, SDK HTTP durumu, 429/503/timeout sayıları, gerçekten gönderilmiş SDK tekrarları, SDK'dan alınan en uzun Retry-After ve yanıta eklenen bekleme ayrı izlenir. İstemci HTTP'siz timeout için yerel konsolda `SHINKA_CALENDAR_CLIENT_TIMEOUT` gösterir; sunucuyu iptal etmez ve bir yazmanın olup olmadığını söylemez. Sunucu özeti SDK çağrısı veya veritabanı operasyonu eklemez. Ham hata, sağlık tarihi, saat dilimi, hesap/satır/işlem kimliği, fingerprint ve revizyon teşhis kayıtlarına girmez; rastgele istek kimliği mevcuttur.

- `ACKNOWLEDGED` + `NOT_VERIFIED`: SDK fiziksel dönem yazmasını onayladı, ancak Calendar'ın readback ve cevap doğrulaması tamamlanmadı. SDK onayı güncel satır kanıtı değildir.
- `OUTCOME_UNKNOWN`: Dönem yazma çağrısı başladı fakat kullanılabilir onay gelmedi. Yeni yazma veya geri alma anlamına gelmez.
- `RESULT_OBSERVED_RECEIPT_PENDING`: Mevcut salt okunur kontrol, asıl makbuz/geçmiş ile uyumlu dönem sonucunu gözlemledi; makbuz hâlâ beklemede. Buna ulaştırmak için ayrı çağrı eklenmedi. Onamın tek başına yazılması bu kategoriye girmez.
- `VERIFIED`: Tam işlev yanıtı hazırlanmış; istemciye teslim veya ekranda gösterim ayrı ölçümdür. Doğrudan add/edit ölçüldü; explicit `resume` için yeni özet eklenmedi. Dış sunucu kesilirse özet hiç üretilemeyebilir.

### LOCAL_SYNTHETIC_SDK_SHAPE

Gerçek Calendar işleyicisi ve kimlik/onam sınırları, bellek içi SDK biçimli sentetik sağlayıcı. Sayımlar çağrı defteriyle mutabık. Bekleme saati kusur senaryolarında sentetik. Her başarılı sütun bir örnektir. Hücre: **read / write / ms**. Bu süreler HTTP, canlı veri veya Android ölçümü değildir.

| Aşama | Ekleme | Taşıma | İlk onamla ekleme |
|---|---:|---:|---:|
| Başlangıç işaretçisi | 0 / 0 / 0,1 | 0 / 0 / 0,0 | 0 / 0 / 0,0 |
| Erişim | 5 / 0 / 0,4 | 5 / 0 / 0,3 | 5 / 0 / 0,2 |
| Makbuz araştırması | 2 / 0 / 1,0 | 2 / 0 / 0,4 | 2 / 0 / 0,4 |
| İlk gözlem | 15 / 0 / 1,7 | 15 / 0 / 1,2 | 4 / 0 / 0,3 |
| Makbuz oluşturma | 16 / 1 / 0,9 | 16 / 1 / 0,6 | 16 / 1 / 0,4 |
| Yazma öncesi gözlem | 8 / 0 / 0,6 | 8 / 0 / 0,5 | — |
| Makbuz geçmişi | 1 / 0 / 0,3 | 1 / 0 / 0,1 | — |
| Dönem yazma | 15 / 1 / 0,9 | 15 / 1 / 0,8 | — |
| İlk onam başlangıcı | — | — | 0 / 0 / 0,2 |
| Onam kaydı | — | — | 24 / 1 / 1,0 |
| Onam olayı | — | — | 18 / 1 / 0,5 |
| İlk onamla dönem | — | — | 18 / 1 / 0,5 |
| Readback | 15 / 0 / 2,5 | 15 / 0 / 0,7 | 15 / 0 / 0,6 |
| Sonuç doğrulama | 1 / 0 / 1,3 | 1 / 0 / 0,6 | 1 / 0 / 1,0 |
| Makbuzu sonuçlandırma | 15 / 1 / 0,5 | 15 / 1 / 0,5 | 15 / 1 / 0,3 |
| Makbuzu doğrulama | 1 / 0 / 0,3 | 1 / 0 / 0,3 | 1 / 0 / 0,2 |
| Yanıt öncesi doğrulama | 10 / 0 / 1,2 | 10 / 0 / 1,4 | 10 / 0 / 0,8 |
| **Toplam** | **104 / 3 / 11,5** | **104 / 3 / 7,2** | **129 / 5 / 6,4** |

Yuvarlama nedeniyle süreler birebir toplanmayabilir. 60 sn Retry-After ile readback 429: 69/2, ek deneme yok, yazma onaylı fakat doğrulama yok. 2 sn Retry-After ile 429: 105/3, bir ek SDK okuması, doğrulandı. Genel SDK 503: 69/2, kaynak HTTP 503 ve işlev HTTP 500 ayrı, SDK 7 sn bilgisi korunur, otomatik yazma yok. SDK timeout: 69/2, kaynak HTTP yok, timeout ayrı sayıldı. Kayıp yazma onayı: 57/2, `OUTCOME_UNKNOWN`; mevcut salt okunur kontrol 0 yazmayla `RESULT_OBSERVED_RECEIPT_PENDING` verdi. Sentetik 429 süresi sağlayıcıms beklemesi değildir.

**Regresyon kanıtı:** `LOCAL_SYNTHETIC_RUNTIME` RC17/18/20/22 geçti. `LOCAL_SYNTHETIC_CLIENT_TIMER`: tek istemci isteği, tek yerel timeout bildirimi, hassas veri yok. **Canlı yazmasız işlev yoklaması:** Eksik istekle 403 `TERMS_REQUIRED`, 5 okuma, 0 yazma; sunucu aşama özeti üretildi. Başarılı canlı kayıt ve Android uçtan uca süre: **Ölçülemedi / NOT_RUN**. Full Health: **NOT_RUN**.

**Sonraki optimizasyon adayları:** Aynı kabul anında önceki makbuzu arayan ve bekleyen/revizyon kapsamını sorgulayan okumaları, aynı filtreleri ve bağımsız sınırları koruyacak biçimde tek sınırlı gözlemde denemek. Açık saat dilimi yoksa, aynı doğrulama noktasında zaten alınmış saat dilimi kanıtını yeniden kullanmayı incelemek. Bunlar tasarım adaylarıdır, güvenli okuma tasarrufu bu aşamada kanıtlanmadı. Farklı yazmaların öncesi/sonrası kimlik, yaşam döngüsü, gizlilik, sağlık onamı/olayı ve sonuç kanıtları; fiziksel yazma sonrasındaki bağımsız dönem ve makbuz okumaları kaldırılmamalı.

## First Shinka / LIVE_REFERENCE_READ_ONLY

| Kategori | Eşleme | Aktif, iki dilde tam çift |
|---|---:|---:|
| CONNECTION_AND_SHARING | 67 | 44 |
| FOCUS_AND_PROGRESS | 31 | 32 |
| NOVELTY_AND_DISCOVERY | 52 | 56 |
| REST_AND_SLOW_DOWN | 35 | 30 |
| SELF_CARE_AND_WELLBEING | 30 | 66 |
| SIMPLICITY_AND_LETTING_GO | 25 | 32 |
| **Toplam** | **240** | **260** |

260 aktif, 0 pasif. 6 kategori, 240 tam kombinasyon (12 × 4 × 5, `UNKNOWN` dahil), 260 çift: onaylı kaynakla 506 tam eşleşme, 0 eksik/çakışan satır. 0 boşa çıkan kategori bağlantısı, 0 kullanılabilir aktif çifti olmayan eşleme, 0 eksik dört metinli çift. Canlı kullanıcı ataması yaratılmadı. `contentLibrary` admin yoklaması mevcut Terms kısıtında 403 aldı; bunun yerine referans kayıtları salt okunur alındı, uygulamanın aynı kaynak karşılaştırıcısı ve seçim kütüphanesi sağlanan kopyalarla çalıştırıldı.

Ay: 112 canlı aralık, 0 boşluk/çakışma, gözlem anında tek `WAXING` aralığı. 2.1.19 astronomi üreticisiyle aylık iki yıllık ufuk için 104/104 aynı aralık; gereken son 2029-01-01 00:00 UTC, depolanan son 2029-01-07 13:26:54.727 UTC. Sonraki aylık ufuk bakımı mevcut süreçte kalır.

`CONTENT_NOT_READY` HTTP 503: günlük seçim kütüphanesi bağlantısı yoksa, hazırlık sonucu hazır değilse, beklenen 6/240/260 kayıt sayısı/kimlik bütünlüğü tutmazsa (eksik veya fazla set dahil) ya da hiç aktif çift kalmazsa. Tek bir kategoride aktif çift yoksa diğer kategorilere düşebilir; bu canlıda gözlenmedi. Yanlış eşleme `CONTENT_MAPPING_CONFLICT`, eksik/bozuk seçili metin `DAILY_CONTENT_REFERENCE_*`, eksik/geçersiz Ay `MOON_*` ailesidir. Sentetik olarak bir eksik çift, bir fazla çift, yanlış kategori, tüm pasif çiftler ve tek boş kategori ayrı sınandı. Güncel bir Android olayının nedeni ölçülmedi.

Depoda kayıtlı ve onaylı kaynak `Shinka_Free_260_YS_Suggestion_TR_EN.xlsx` ve iki eşleme dosyasıdır. 1.000 çiftlik kaynak, sürüm geçmişi veya içe aktarma kanıtı bulunmadı; aritmetik fark **740**, ancak 260'ın o setin alt kümesi olduğu kanıtlanmadı. Onaylı 260 seti günlük atamaya yeterli. 1.000 ürün hedefi olarak onaylanırsa önce yetkili dosya, eşleştirme/ters eşleşme ve tekrar kontrolü, mevcut 260 kimliğini koruma ve kesin adet bekleyen seçim/Health/import sözleşmelerinin ayrı incelemesi gerekir. Doğrudan 740 çift eklemek mevcut üretim seçiminde `CONTENT_NOT_READY` yaratır. İçeriğe, kullanıcı verisine ve Ay deposuna yazılmadı.
