# 097 — Yayımlanmış içerik kabulü ve OD-008 karar kaydı

**Buildmarker-097 / HC-096.0 · Test · 30 Kasım 2026**

## Yayımlanmış 096 Health sonucu

Kullanıcının sağladığı Full Health koşusu `465800f2-d72e-4dd2-b31a-cf8e052c944f`, Buildmarker-096 / HC-095.0 için **161 PASS, 1 FAIL, 0 BLOCKED** döndürdü. Shinka’nın açık Build ekranında PUBLISHED durumu, sürüm ve toplamlar doğrulandı. Aşağıdaki vaka sonuçlarının kaynağı kullanıcının sağladığı koşudur.

| Vaka | Sonuç | Kanıt |
| --- | --- | --- |
| H05-009 | PASS | `VERIFIED_IMPORTED`, `ready:true`. Özgün kaynak ve OD-008 ile onaylı etkin kaynak SHA-256 değerleri beklenen değerlerle eşleşti. 6 kategori, 240 eşleme ve 260 çift doğrulandı. Eksik ve çelişkili kayıt sayısı sıfır. |
| H09-004 | PASS | İçerik doğrulaması ve Ay hazırlığı birlikte geçti. |
| H02-006 | FAIL | Çözülmüş OD-008 için karar kaydında `resolution_rule` eksikti. Vaka, içerik satırlarından bağımsız olarak çözümlerin dayanağını denetler. |

096 teslimindeki bekleyen hosted içerik kabulü bu koşuyla tamamlandı. Ürün sahibinin SHF-002.message_tr için onayladığı yazım “dakikaları”. Kararın yetkisi, özgün çalışma kitabı ve etkin sürüm için SHA-256 değerleri [Kaynak Otoritesi](../SHINKA_SOURCE_OF_TRUTH.md) ve [İçerik Modeli](../SHINKA_CONTENT_MODEL.md) içinde kayıtlıdır.

## OD-008 ve Health

097, OD-008 karar kaydını ürün sahibinin açık onayına ve tek hücrelik değişikliğe bağlar. H02-006 çözülmüş her karar için dayanak aramayı sürdürür. Yayımlanmış 096 vaka sonucu, kendi sürümüyle saklanır.

096 kodu ve kanonik belgeyle yerel tekrarda `badResolved=["OD-008"]`, `badOpen=[]` ve `undocumented=[]` çıktı. OD01, HC-096.0 kataloğundaki H02-006’yı doğrudan çalıştırır. 188 vakalık katalogda H02-006, H08-007 ve H13-015 güncellendi. Eklenen ve silinen vaka sayısı sıfır.

Son yerel Chromium ve WebKit koşularının her birinde OD01, T19, T20 ve DM01 geçti. İki koşuda da sayfa hatası sıfırdı. OD01, düzeltilmiş 12 karar üzerinden gerçek H02-006 sonucunu PASS olarak okudu. Aynı denetim, çözüm kuralı kaldırıldığında veya yalnız boşluktan oluştuğunda yalnız OD-008’i işaretleyerek FAIL verdi.

## Calendar — yayımlanmış doğrulama

Yayımlanmış Shinka arayüzünde 096 sürümü ve hedef admin profili eşleştirildi. Başlangıçta hesapta bir dönem ve altı tamamlanmış makbuz vardı. Yeni test tarihindeki gösterge tahmini bir aralıktı. Önceden kaydedilmiş bir başlangıç seçilmedi.

| 096 uygulama işlemi | Gözlem |
| --- | --- |
| Ekleme ve yeniden açılış | Yeni `a095a603-de1e-47bc-8c3c-2c0a08bd9a88` işlemi PENDING kaldı. Uygulamadaki **Check status → Continue the same change** sonrasında aynı makbuz APPLIED oldu ve arayüz “Period start saved” gösterdi. Uygulama yeniden açıldığında test günü kayıtlı bir başlangıçtı. Salt okunur dönem tablosunda başlangıçtaki dönem ve tek yeni test dönemi bulundu. |
| Taşıma | Arayüzde aynı test dönemini bir gün ileri taşıma işlemi `485fbe08-3f83-4cb3-b038-41a1b9580aca` olarak başladı. Check → Continue ve uygulamayı yeniden açtıktan sonraki aynı işlem denemesi tamamlanamadı. Son okumada makbuz PENDING, bağlı native dönem `6b0d302ec0b10088e0a4c9f3`. Eski test tarihinde bir, hedef tarihte sıfır kayıt vardı. |
| Silme | NOT_RUN. Taşıma doğrulanana kadar yeni bir değişiklik başlatılamıyor. Son okumada bir test dönemi ve başlangıçtaki diğer dönem vardı. |

İlk eklemenin HTTP 429 yanıtını hem platform çağrı kaydı (`f5225aa9d6e94c88895084edf1e41498`) hem Calendar işlev logu doğruladı. İstek `de3b1170-db05-4754-b6cb-9508ba6e1402`, aşama `CALENDAR_PERIOD_WRITE`, alt aşama `LIFECYCLE_OPERATION_READ`, hata `TEST_LIFECYCLE_UNAVAILABLE`. 135 ms süre alt aşamanın ölçümüdür.

Taşımanın ilk çağrısı HTTP 429 döndü (platform çağrısı `0a4b325843a1479ca52b27f3f2d059da`). Aynı işlem için bir UI Continue isteği, `CALENDAR_PREFLIGHT` aşamasında 49 native okuma ve sıfır yazımdan sonra 11.000 ms bekleme kaydetti. Son yanıt yine HTTP 429 / `RATE_LIMITED` oldu (istek `f75115ce-3ad9-436b-a433-e5a103b42f71`, 12.882 ms). Son denemede güncel PENDING kontrolü ile Continue arasında 11,7 saniye bırakıldı. Ekranda “Saving your changes” görüldü. Sonraki makbuz ve dönem okumaları taşımanın hâlâ beklediğini gösterdi. Yönetim ekranı yalnız makbuz, dönem ve log okumak için kullanıldı.

## Yerel yürütme ve yayın

Yerel uygulama testinde sekmeye dönüş, açık bir durum sorgusuyla çakıştığında 096 aynı işlem için üç `read` ve bir `resume` gönderdi. 097 otomatik okumayı açık sorgu veya mutasyon sırasında atlar. Aynı senaryoda bir `read` ve bir `resume` gönderildi. İşlem sonrasındaki olağan yenileme çalıştı. Canlı 429’larda bu çakışmanın katkısı ayrı olarak ölçülemedi.

096 istemcisinde 429 sonrasında durum sorgusu sunucunun bildirdiği bekleme dolmadan yeniden gönderilebiliyordu. 097, Check ve Continue düğmelerini bu süre boyunca bekletir. Süre dolunca yalnız düğmeler açılır. Yeni bir sorgu veya yazma için kullanıcının yeniden basması gerekir. Chromium ve WebKit’in her birinde 21/21 seçili regresyon ve 20/20 Calendar arayüz senaryosu geçti. İki motorda da sayfa hatası sıfırdı. TR ve EN arayüzlerinde 390 px genişlikte, 11 saniyelik beklemenin sınırında çağrı sayısı doğrulandı. Kontrollü saatle 26 saniyelik bekleme, hesap değişimi ve eski isteğin kimliğinin korunması da sınandı.

Typecheck, lint, build, bağımlılık ağacı ve üretim bütçesi denetimleri geçti. İlk yükleme JavaScript boyutu 150.451 gzip bayt, CSS 13.207 gzip bayttı. Dokuz rotanın üçer sentetik açılışında sayfa hatası veya döngü görülmedi.

`npm run health:repo`, Buildmarker-097 / HC-096.0 için sıfır başarısız kontrol döndürdü. `node scripts/recordBuild.mjs --check`, aktif geçmişte 093–097 arasındaki beş paketi doğruladı.

Yayın sahibi Test teslimini main’e aldıktan sonra Base44’te değişen Health shared kodunu kullanan `internalHealth` işlevini eşitleyip aynı commit’in frontend’ini yayımlar. Ardından mevcut test hesabında Takvim'i açar. Bekleyen taşıma için önce **Check status**, hâlâ PENDING ise açık **Continue the same change** kullanılır. Taşıma doğrulanınca yalnız bu dönem silinir ve Takvim yeniden açılarak yokluğu okunur. İçerik kabulü tamamlanmıştır.
