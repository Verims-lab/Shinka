# 096 — İçerik kaynağı ve Calendar devam işlemi

**Buildmarker-096 / HC-095.0 · Test teslimi · 30 Kasım 2026**

Yayın sonrası kullanıcı, 096 koşusunda H05-009 ve H09-004 ile içerik ve Ay hazırlığının doğrulandığını bildirdi. Teslim anında bekleyen içerik kabulü bu koşuyla tamamlandı. H02-006’nın kaynak karar kaydı bulgusu ve Calendar gözlemleri [097 takip kaydında](SHINKA_PUBLISHED_ACCEPTANCE_097.md).

Ürün sahibi, SHF-002’nin Türkçe mesajındaki “dakikaları” yazımını onayladı. Yayımlanmış 095 doğrulayıcısı bu alanı özgün çalışma kitabıyla karşılaştırıp çakışmayı gösterdi. 096, ürün kararını kaynak doğrulamasına ve günlük içerik seçimine uygular. Calendar’da daha önce oluşturulmuş ekleme makbuzu, yayımlanmış 095 üzerinde aynı işlem kimliğiyle tamamlandı.

## İçerik doğrulaması

| Kapsam | Sonuç |
|---|---|
| Sürüm | Shinka Build & Environment ekranında PUBLISHED, Buildmarker-095 / HC-094.0 okundu. Calendar yanıtı `calendar-readback/095`, yetkili içerik işlevi 095’in alan bazlı çakışma tanısını verdi. Bu eşleşme ilgili davranış ve sürüm işaretleri üzerinden doğrulandı. |
| Yayımlanmış 095 | Altı kategori ve 240 eşleme tam eşleşti. 260 çiftin 259’u eşleşti. Tek çakışma ve tek eksik kaynak eşleşmesi aynı çifte aitti. `verify` yanıtı SHF-002 ve `message_tr` alanını işaret etti. |
| Ürün kararı OD-008 | Özgün çalışma kitabında “dakikeleri”, mevcut native satırda “dakikaları” yazıyor. Onay yalnız bu hücreyi kapsıyor. Çalışma kitabı ve özgün dışa aktarım saklandı. Canlı içerik satırına yazma gerekmedi. |
| Yerel 096 | Gerçek kaynak dizileri ve sentetik native ID’lerle `CONTENT_OD008` geçti. 6 kategori, 240 eşleme ve 260 çift tam eşleşti. Tüm entity’lerde eksik ve çakışma sıfırdı. Önceden atanmış günlük kart aynı çift ve kategori ID’leriyle çözüldü. |
| 29 Kasım referans çıktısının 096 ile yerel tekrarı | Aynı 506 dışa aktarılmış referans kaydıyla 260 benzersiz kaynak/native ID ilişkisi doğrulandı. SHF-002’nin mevcut native ID’si korundu. Tam planın oluşturulacak ve çakışan kayıt sayısı sıfırdı. |
| Yayımlanmış 096 | Sahada geçerli kaynak kabulü, 096 içerik kodunun yayınından sonra bağımsız tam `verify` gerektiriyor. |

`sourceHash` özgün dışa aktarımı, `effectiveSourceHash` onaylı yazımı içeren sürümü tanımlar. H05-009 ve H09-004 aynı okumayı paylaşır. İki SHA-256 değeri, tam native eşleşmeler ve sıfır çakışma birlikte doğrulanır. [İçerik sözleşmesi ve özet değerleri](../SHINKA_CONTENT_MODEL.md)

## Calendar — yayımlanmış kabul

| Uygulama işlemi | Kanıt |
|---|---|
| Ekleme | 094’te kalan `48d8d5be-84cb-40bd-b709-a0ecdffaa217` işlemine `calendar-readback/095` üzerinde devam edildi. Geri okuma sırasında HTTP 429 görüldü. Sonraki doğrulamada aynı makbuz APPLIED oldu. Calendar yeniden açıldığında aynı native ID’ye sahip tek test dönemi okundu. |
| Taşıma | Calendar arayüzünden başlatılan `c964aa87-cc9b-4e1d-83ab-810d6450b627` işleminde yazma sonrasındaki `CALENDAR_READBACK` aşaması 5.781 ms'de 429 döndü (istek `6f06ffda-1910-4ed4-942b-69fe090babe3`, bekleme 20 sn). Aynı makbuzla devam yanıtında `mutationConfirmed:true`, sonraki bağımsız okumada APPLIED görüldü. Eski tarihte 0, yeni tarihte aynı native dönem kimliğiyle 1 kayıt vardı. Yayımlanmış ekranda da yeni tarih kayıtlı dönem başlangıcı olarak göründü. |
| Silme | Yayımlanmış Calendar'da taşınan test dönemi seçilerek silme onaylandı. `be08fe2e-f851-43e8-bad5-b3061df4d621` işleminde PENDING okundu. Aynı işlemin `CALENDAR_READBACK` aşaması 14.287 ms'de HTTP 429 döndü (istek `2c33ee81-08bf-478a-ac7a-a54575cacc30`, bekleme 3 sn). Salt okunur yönetim ekranında hesaba ait 1 dönem kalmıştı. Özgün makbuzla devam, `mutationConfirmed:true` ve 0 test dönemi döndürdü. |

Ekleme, taşıma ve silme boyunca test döneminin native ID’si `6b0d245716a75ede4a6dea61` idi. Eklemenin ilk `CALENDAR_READBACK` yanıtı 17.234 ms'de HTTP 429 döndü (istek `61eadbab-7472-4c16-aee8-654cbfef4fe0`, bekleme 1 sn). Taşıma ve silme uygulamada başlatıldı. Kota yanıtlarından sonra aynı makbuzlara Base44 yönetimindeki yetkili `calendar` işlevinin `resume` eylemiyle devam edildi. Veriler ve makbuzlar Calendar'ın normal sahiplik, onam, revizyon ve sonuç kontrollerinden geçti.

Son bağımsız `read`, silme makbuzunu APPLIED gösterdi. Hem native ID hem de taşındığı tarih için sonuç 0'dı. Yayımlanmış uygulama “Period start deleted” gösterdi. Hesapta başlangıçta bulunan diğer dönem korundu. [İşlem kimlikleri, süreler ve salt okunur sonuçlar](hosted-followup-096/published-095.json)

## Calendar — 096 istemci düzeltmesi

095 arayüzünde **Check status** ile PENDING okunduktan sonra **Continue the same change** aynı durum okumasını tekrar gönderiyordu. 096’da kullanıcı Continue’a bastığında, aynı oturum ve aynı makbuz için henüz geçerli olan açık Check sonucu bir kez kullanılabilir. İstemci mevcut işlem kimliği ve revizyonuyla `resume` gönderir. Kontrol süresi dolmuşsa veya oturum değişmişse yeni doğrulama gerekir. Yanıt kaybolursa ekranda başarı göstermek için gerçek sonucun yeniden okunması gerekir. Calendar backend sürümü `calendar-readback/095` olarak kalır.

095'te etkin görünen silme düğmesine basıldığında onay penceresinin açık kaldığı gözlendi. Yerel uygulamada ön plana dönüş okuması bu davranışı yeniden üretti. Aynı testte ikinci bir istemcinin dönemi başka güne taşıması, eski tarihli onayın taşınmış kaydı silebildiğini gösterdi. 096 görünür tarihi ve native ID'yi yeni okumayla karşılaştırır. Okuma sırasında kullanıcı vazgeçebilir. Hedef değiştiğinde yeni tarihte yeniden açık onay gerekir.

## Yerel kontroller

Chromium ve WebKit’te seçili 29’ar regresyon geçti. İki motorda da sayfa hatası sıfır. Calendar ekranındaki Check ve Continue düğmeleri her motorda 20 yerleşimde denendi. Açık Check’ten sonraki işlem dizisi tek `read` ve tek `resume` oldu. RC27, çift dokunma, süresi dolmuş kontrol, oturum değişimi ve yanıt kaybını ayrıca doğruladı.

Typecheck, lint, build, Repo Health, build geçmişi, bağımlılık ağacı ve paket boyutu kontrolleri geçti. npm bağımlılık kontrolü sıfır bilinen açık bildirdi. Başlangıç JavaScript’i 150.453 / 165.000 gzip bayt, CSS 13.207 / 16.000 gzip bayt ölçüldü. 188 Health case’inde 7 güncelleme, 0 ekleme ve 0 silme var. Bu çalışma kapsamındaki canlı Full Health durumu `NOT_RUN`. [Test kimlikleri, Health eşlemeleri ve kalite sonuçları](hosted-followup-096/local-checks.json)

## Yayın sırası

1. Yayın sahibi Test teslimini main’e alıp Base44’te aynı commit’in shared kodunu ve bu kodu içe aktaran işlevleri birlikte senkronize eder. Etkin içerik için `contentLibrary`, `dailyMessage`, `notificationSchedule`; Health sözleşmesi için `internalHealth`; ortak tanı alanları için ayrıca `accountPrivacy`, `adminTestTools`, `applicationSession`, `calendar`, `domainAccess`, `onboarding`, `pattern`, `termsAcceptance`, `validateContentArtifacts`, `you`. Bildirim gönderimi ve scheduler kapalı kalır.
2. 096 frontend’ini yayımladıktan sonra Build & Environment’da Buildmarker-096 / HC-095.0 doğrulanır.
3. Yetkili admin, `contentLibrary` üzerinde salt okunur tam `verify` çalıştırır. Beklenen sonuç `VERIFIED_IMPORTED`, `ready:true`, iki doğru kaynak özeti, tam 6/240/260 eşleşme ve sıfır çakışmadır.
