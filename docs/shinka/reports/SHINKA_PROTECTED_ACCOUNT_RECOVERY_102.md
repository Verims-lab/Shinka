# Yönetici hesabında kesintiye uğramış silme — 102

## Kaynakta doğrulanan davranış

İş Analizi v2.5, Use Case v1.4, Teknik Analiz v1.1, Veritabanı Tasarımı v1.2 ve Entity İlişkileri v1.2 incelendi. Model, `UserProfile.user_id` üzerinden ayrı native kimliğe bağlanır. Eski INACTIVE odaklı kişisel silme tarifinin yerine 023’te onaylanan silme ve doğrulama akışı uygulanır. 076, sağlayıcı dönüşü ve güncel Terms kabulü için geçerli kaynaktır.

`adminTestTools` paneldeki `DELETE_USER` işlemini `AdminTestOperation` üzerinde yürütür. Kendi hesabını ve son yöneticiyi hedeflemeyi engeller. Yetkili başka bir yöneticinin başlattığı silme kısmen tamamlandığında aynı işlem kimliğiyle, geçerli yetki ve kontrol noktaları üzerinden sürdürülür. Tamamlanmış kayıt ürün erişimini kapatan bir işaret olarak kalır. Bu işlem `UserPrivacyRequest` oluşturmaz. Kişisel silme ayrı bir kanaldır ve ürün erişimini kendi talep kaydıyla kısıtlar.

Panel işleminde sunucu önce iş kaydını doğrular. Ardından bekleyen bildirimleri durdurur, hedefin döngü ve regl kayıtlarını, Pattern özetini, tercihlerini ve profilini temizler, native `User` kaydını en son kaldırır. Günlük içerik geçmişi ve onam/denetim kayıtları panelin saklama kurallarına tabidir. Bu işlem mevcut Terms kabulünü sıfırlamak üzere tasarlanmamıştır. Zaman aşımından sonra mevcut işlem kimliğiyle durum kontrolü yapılır. Kaydedilmiş kontrol noktaları yeniden çalışmayı sınırlar. Başarı, güncel kalıntı ve native varlık sorgularına bağlıdır. Native `admin` rolü, ayrı bir Builder sahibi kimliğini tanımlamaz. Panel kendi hesabını silme ve son yönetici kurallarını, kişisel silme kanalı ise bütün native yöneticiler için korumayı uygular.

Apple ve Google dönüşünde native oturumdan sonra `applicationSession` yaşam döngüsü kontrolü çalışır. İki silme kanalı da aynı erişim engeli kodunu üretebilir. AuthContext bu kodu alırsa uygulama Hesap ve Gizlilik ekranına gider. Build 084 normal kullanıcının mevcut kişisel silme talebini durum sorgusuyla bulup aynı talebe açıkça devam etmesini sağlar. Yönetici koruması ise durum sorgusunu da reddettiğinden, mevcut bir kişisel talebi olan yöneticiye yalnızca genel koruma mesajı görünebiliyordu. Panel işlemi varsa gizlilik uç noktası işlem çakışması döndürür. Tek başına yönetici rolü ürün oturumunu engellemez. Yönetici koruma metni normal Hesap ve Gizlilik ekranında da gösterilebilir. Görülen metin canlı hesabın hangi işlemi taşıdığını kanıtlamaz. Yeniden kurulum sunucudaki kimliği veya işlem kayıtlarını sıfırlamaz.

## 102 davranışı

Native yöneticiye bağlı kişisel silme talebi için salt okunur sorgu inceleme gerektiğini bildirir. Başlatma ve devam etme yetkileri kapalı kalır. Yönetim işlemi çakışması yaşandığında ekran mevcut işlemin ayrı kanalda incelenmesini ister. Kısıtlı ekran durumu yeniden sorgulamaya ve oturumu açıkça kapatmaya izin verir. Ürün oturumu, normal kullanıcının aynı talebi sürdürmesi, alınan kurtarma makbuzunun yetki sınırı ve sağlık onamı akışı mevcut kuralları izler.

Onboarding tekrarları için 085 kapsamında onaylı yol **Yönetici Paneli → Test Tools → Onboarding’i Test Et → Yeniden Başlat**. Bu ekran, kurmaca Apple/Google yanıtları ve istemci belleğindeki durumla çalışır. Gerçek profil, Terms kabulü, sağlık verisi ve native yönetici kimliği korunur. 064 gerçek hesap sıfırlama komutunu kullanımdan kaldırdı. Gerçek kullanıcıyla sıfırdan onboarding veya gerçek sağlayıcı doğrulaması gerekiyorsa, bunun için ayrı ve uygun test kimliği/ortamı gerekir. Üretim profilinin hangi alanlarının sıfırlanabileceğini belirleyen yeni ürün kararı gerekir.

## Etkilenen hesabın inceleme sırası

1. Yetkili operatör doğru Base44 uygulaması/ortamını, cihazda görülen Buildmarker’ı ve çalışan `applicationSession` / `accountPrivacy` sürümünü doğrular. Kullanıcıdan tam native `User.id` değerini özel kanaldan alır. E-posta, isim veya kayıt ekranından hedef çıkarılmaz.
2. Salt okunur olarak native varlığı ve rolü, profil sayısı ve durumu, `UserPrivacyRequest.kind/status`, `AdminTestOperation.operation/status/stage`, gerektiğinde açık sağlık temizliği durumu ve ilgili kayıt sayılarını doğrular. Yönetim işlemi biliniyorsa Test Tools **Status** ekranında tam hedef ve işlem kimliği kullanılır. Okuma hatası veya eksik profil, native hesabın silindiğini göstermez.
3. Normal native kullanıcı ve mevcut kişisel talep doğrulanırsa Build 084’teki aynı sağlayıcıyla durum sorgusu ve açık **Devam et** yolu geçerlidir. Korunan yönetici ve kişisel talep birlikte doğrulanırsa destek incelemesi gerekir. Yönetim işlemi doğrulanırsa devam kararı ve yetki kontrolü o işlemin kendi kanalında yapılır. Yarım kalmış bir silmeyi geri alma, rolü düşürme, talebi temizleme veya silinmiş kaydı yeniden oluşturma için onaylı uygulama içi yol yoktur. Native kullanıcı yoksa aktif kalıntılar ayrıca doğrulanır, gerekiyorsa platform incelemesine aktarılır.
4. Herhangi bir canlı değişiklik için ayrı açık yetki gerekir. Bu teslimde canlı kimlik doğrulanmadı ve canlı veri işlemi veya yayın yapılmadı.

## Doğrulama kapsamı

HC-101.0 aynı vaka sayısını korur. H13-019 ve yürütme kapsamına PR28 ve gerçek uygulama kabuğunda korunan yönetici regresyonu eklendi. Bunlar yarım kalmış silme, yetki koruması, tekrarlı salt okunur kontrol, oturumdan çıkış ve başka kullanıcının durumuna erişim sınırını kapsar. 084 sağlayıcı dönüşleri ve 085 simülasyon koşulları ayrı testlerle izlenir. Barındırılan Base44, gerçek Google/Apple oturumları ve fiziksel TestFlight doğrulaması açık kalır.

Odaklı Playwright gizlilik akışı Chromium ve WebKit’te 38/38 geçti. Her iki motorda sayfa hatası sıfırdı. Odaklı Foundation gizlilik seçkisi 18/18 geçti. İlk uygulama içi HealthCheck, yeni Buildmarker içerik doğrulama listesinde olmadığı için DM23’te başarısız oldu. Buildmarker-102 mevcut içerik doğrulama kurallarına alındı. İlk geniş Chromium çalışması Windows’un dizin bağlantısı izni nedeniyle Calendar kota ön kontrolünde durdu. Kota ön kontrolü atlanarak başlatılan geniş tarayıcı koşuları auth-first matrisini tamamladı, ancak sonraki aşamalar sonuç vermeyince durduruldu.

Düzeltme sonrası odaklı PR28, DM23, AT18, SIM01 ve SIM02 testleri 5/5 geçti. Ayrı Chromium çalışmasında kanonik Foundation 854/854 geçti ve sayfa hatası sıfırdı. Yerel uygulama içi HealthCheck 149 PASS, 13 barındırılan ortam önkoşulu nedeniyle BLOCKED, 0 FAIL verdi. TypeScript, lint, build, Repo Health 19/19 ve üretilen beş paketlik geçmiş kontrolü geçti.

## Git başlangıç durumu

Kullanıcının seçtiği `GizemTest`, başlangıçta temizdi ve `origin/GizemTest` ile `28cd573` üzerinde eşitti. Fetch sonrası `origin/main` 39 commit öndeydi. `GizemTest` geçmişi korunarak `b1f29ee` üzerine fast-forward edildi.
