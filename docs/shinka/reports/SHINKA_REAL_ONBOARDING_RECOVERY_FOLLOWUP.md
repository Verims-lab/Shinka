# Korunan yönetici için gerçek onboarding sıfırlaması ve kurtarma

## Etkilenen hesap

Hesap sahibi, 23 Kasım tarihli DELETE_ACCOUNT talebinin IN_PROGRESS ve uygulama profilinin INACTIVE olduğunu Base44 Data panelinde doğruladı. Bu iki kayıt ürün erişimini durdurur. Native User varlığı, native rol, Builder sahipliği, son yönetici durumu, silinen veri kapsamı ve 12 Kasım yönetim işleminin hedefi bağımsız doğrulanmadı. Bu incelemede yetkili canlı Base44 oturumu kullanılmadı.

023 kişisel silmeyi yönetir. 084 mevcut talep ve aynı kullanıcıyla devamı destekler. 102 korunan yöneticiye salt okunur inceleme sonucu verir ve çıkış sunar. 085 gerçek oturum veya sunucu durumu yazmadan görsel prova sağlar. 064 önceki RESET_ONBOARDING yazıcısını kaldırdı. Yeni ürün gereksinimi, gerçek onboarding tekrarına izin verilmesini istiyor. Mevcut kişisel silme kaydından hangi koşullarda çıkılabileceğine dair ayrı karar gerekiyor.

## Salt okunur önizleme ve karar

1. Yetkili Base44 operatörü, canlı Shinka uygulamasını ve mevcut backend sürümünü doğrular. Sahip tarafından verilen tam native ID ile App Users üzerinden mevcut native kimliği, rolü ve son yönetici durumunu, ayrı Builder yüzeyinden sahipliği doğrular. Native kimlik bulunamazsa Recently deleted görünümü salt okunur kontrol edilir.
2. Aynı tam ID ile UserProfile sayısı ve durumu, UserPrivacyRequest türü/durumu/zamanı ve AdminTestOperation hedefi/durumu/aşaması projekte edilir. Yönetim işlemleri target_id üzerinden eşleştirilir. AdminAuditLog ve AdminTestOperation için privacyPolicy.js içindeki aktör/hedef kapsamları ayrı ayrı sayılır. ACCOUNT_CLEANUP kapsamı, açık sağlık silme işleri, Terms kabul kayıtları ve kurtarma makbuzları sayılır. Sağlık değerleri, profil içeriği ve makbuz sırları görüntülenmez. Önceki güvenilir sayım, işlem kaydı veya doğrulanabilir log yoksa mevcut sayılardan geçmiş silme sonucu çıkarılmaz.
3. Operatör önizlemede hedef, doğrulanmış kimlik ve rol, koleksiyon başına kayıt sayısı, korunacak kayıtlar, açık işler ve belirsizlikleri gösterir. Bu önizleme herhangi bir yazma yetkisi vermez.

| Doğrulanmış durum | Sonraki güvenli işlem |
| --- | --- |
| A — Temizlik başlamadı | INACTIVE işaretinin kaynağını ve çalışan iş olmadığını doğrula. İptal için ürün/gizlilik kararını ve ayrı canlı yürütme onayını bekle. |
| B — Kısmi temizlik | Mevcut talep ve denetim kayıtlarını koru. 084 devamı ek veri silebilir. Yönetici koruması, veri kaybından sonra hesabı yeniden açmaya izin veren bir yetki değildir. İncelemeye taşı. |
| C — Uygulama verisi kalktı, native User mevcut | Kalıntı yokluğunu bağımsız doğrula. Mevcut 023 akışı native User kaldırılmadan tamamlanmış sayılmaz. Korunan yöneticinin kimliğini saklayan yeni bir sonuç ve saklama politikası onaylanmadan ilerleme. |
| D — Native User yok | Aktif kalıntı ve platform durumunu doğrula, gerekirse Base44 platform incelemesine ilet. Eski kimliği yeniden oluşturma veya çöp kutusundan otomatik geri yükleme yapma. |
| E — Çakışma veya belirsizlik | Her kaydı kendi işlem kimliği ve hedefiyle eşleştir. Hedefte çalışan süreçler ve son yazmalar doğrulanmadan reset veya iptal başlatma. |

Mevcut sürümde etkilenen hesap için uygulanabilir işlem salt okunur durum sorgusu ve incelemedir. Normal kullanım için desteklenen canlı mutasyon bulunamadı. Yeniden giriş, mevcut talep veya INACTIVE profili değiştirmez. Temizlik bütçesi sınırı ya da bir hata IN_PROGRESS bırakabilir. Yalnız durum alanı son başarılı veri yazmasını göstermez.

## Gerçek reset için uygulama sözleşmesi

- Ayrı REAL_ONBOARDING_TEST_RESET işlemi. Sunucuda taze native admin doğrulaması, açıkça seçilmiş ve sunucuda izin verilen kendi test kimliği, uygulama kimliği ve yazma kapsamına bağlı kısa ömürlü imzalı önizleme, açık onay ve tek işlem kimliği. Yalnızca yeni gizlilik talebi olmayan ve profil/sağlık/iş durumları tutarlı hedefler uygundur. Kesintiden sonra aynı kimlikle salt okunur Status ve sınırlı Resume kullanılır.
- İlk onay kapsamı, yalnızca test olarak kayda alınmış UserProfile ile UserPreferences kayıtları ve gerekiyorsa ayrı olarak onaylanmış test UserDailyMessage kayıtlarıdır. Onboarding kararı profil, tercihler, sağlık verisi ve günlük atamadan türetilir. Native User, Google bağlantısı, sahiplik, admin rolü, UserTermsAcceptance, onam olayları ve gizlilik/denetim geçmişi korunur. Aktif sağlık verisi ve açık sağlık işlemi bulunan hedefi reset reddeder. Sağlık işlemleri mevcut onam ve doğrulama kanalında kalır.
- İlk mutasyondan önce kalıcı işlem kaydı ve hedefe özel yazma engeli gerekir. İşlem tamamlanana kadar gecikmiş veya eşzamanlı ürün, gizlilik ve yönetici yazmaları dışlanmalı. Tamamlanmış adımlar yeniden yazmadan okunarak doğrulanır. Son adım, yalnızca izinli test kayıtlarının kaldırıldığını, native kimliğin ve korunan kayıtların kaldığını ve gerçek onboarding çözümleyicisinin yeni giriş aşamasını seçtiğini doğrular. Bilinmeyen sonuçta engel açık kalır. İlk, ikinci ve üçüncü resetin her biri ayrı işlem kimliğiyle aynı koşullardan geçer. Aynı Google oturumunun native kimliği korunur ve güncel Terms kabulü yeniden kayda geçirilmez.
- Mevcut Base44 Entity çağrıları çok koleksiyonlu işlem veya dağıtık kilit garantisi sunmuyor. Var olan silme komutunun kontrollü bakım penceresi tüm yazanların durdurulduğu ve sürdürülen çağrıların bittiği doğrulandıktan sonra kullanılır. Yeni reset için eşdeğer tek-yazan bakım modu ve doğrulanmış tahliye ya da güvenilir bir ortak yazma koordinatörü gerekiyor. Yerel Promise kapısı ve yeniden okuma, paralel canlı yazıcıları engellemez. Bu kanıt olmadan yıkıcı bir üretim reseti etkinleştirilmedi.
- Mevcut bekleyen talebe özel bir gelecek işlemi, resetten ayrı tutulmalıdır. Kişisel silmenin korunan native kimlikle nasıl çözüleceği, tutulacak kanıt ve terminal durum için açık ürün/gizlilik kararı gerekir. Canlı uygulamadan önce tam hedef ve kapsam için operatörün açık yürütme onayı, işlem sonrası bağımsız readback ve gerçek Google → onboarding → Home doğrulaması gerekir.

## Doğrulama

PR29 ilk koşuda fixture içinde ikinci profil oluşturduğu için başarısız oldu. Mevcut profil kullanılarak düzeltilen odaklı Foundation koşusu 10 PASS, 0 FAIL, 0 BLOCKED ve 0 sayfa hatası verdi. TypeScript, ESLint, Vite build, Repo Health 19/19 ve beş paketlik tarihçe doğrulandı. Tam Foundation, uygulama içi Health ve ayrı Chromium/WebKit sağlayıcı matrisleri bu takipte yeniden çalıştırılmadı. Canlı Base44 ve fiziksel TestFlight doğrulaması yapılmadı. Takipte test, yerel Health kapsamı ve dokümantasyon değişti. Ürün davranışı için yeni Buildmarker üretilmedi.
