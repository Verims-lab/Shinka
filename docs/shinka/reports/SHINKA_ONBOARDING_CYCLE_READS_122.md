# Cycle ekranındaki Bitir işlemi · Buildmarker-122 / HC-121.0

İlk onam, olay, iki döngü ayarı ve ilk dönem kaydında okuma sayısı **139’dan 86’ya** indi. Dört kalıcı yazma ve yedi son kanıt okuması korundu. Gerçek SDK’larla yerel HTTP ölçümünde ilk tam kaydın medyanı **2450,4 → 1935,2 ms** oldu. Her sürümde üç örnek alındı ve her backend HTTP yanıtına aynı 8 ms gecikme eklendi. Kalite kontrolleri aynı makinede çalışıyordu. Üç çiftin ikisi hızlandı. Tamamlanmış isteğin tekrarında 32 → 29 okumaya rağmen medyan 427,9 → 429,9 ms oldu. 121 ölçümü aynı kaynakta yeniden üretildi, 122 ayrı ölçüldü. [Önce/sonra senaryoları, süreler, aşamalar ve kalan okumaların gerekçeleri](onboarding-cycle-finish-122/README.md) · [121 ham ölçümü ve yöntemi](onboarding-cycle-finish-121/README.md)

## Teslim kaynağı

11 Aralık 2026’da GitHub’dan alınan main `60d01715379c7ca531293c3e1a00252d14dcce4a` idi. Yerel Test ve origin/Test `9586e05` üzerinde eşitti. Test, kendisine özgü commit veya çatışma olmadan 36 commit fast-forward edildi. Önceki ölçüm raporu ve araçları özgün halleriyle teslim kapsamına alındı. Paket geçmişi 118–122.

## Değişiklikler ve güvenlik sınırları

- Normal onboarding girişindeki ilk sunucu kabulü korunuyor. Cycle’ın dört izinli tek-sahipli yazmasında, bir yazmanın aynı tarafındaki aktör ve hedef tek kez doğrulanıyor. Yazma başına **önce beş, sonra beş** SDK okuması var. Ham oturum, native User, güncel Terms kabulü, lifecycle ve sağlığa özgü gizlilik kontrol ediliyor. Aktörün admin olması başka hesap adına yazma yetkisi sağlamıyor. Sağlık verisi yazılmadan hemen önce ACTIVE profil, silme işi, günlük tamamlanma işareti ve ilgili grant kontrol ediliyor. Terms sürümü, izin denetimleri sırasında değişirse işlem ilerlemiyor. Genel native yazıcı ve tarihî reset kabulü ayrı kalıyor.
- İlk envanter, kabulden sonra olay, ayar ve dönemi birlikte okuyor. Aynı üç okuma hâlâ sayılıyor. Grant zamanı ve kimliği, mevcut satırlar ve değişmez alanlar karşılaştırılıyor. Dört yazmada da SDK yanıtındaki satır kimliği, sonraki bağımsız okumada bulunan kimlikle eşleşmeli. İlk onam aynı alanlarla başka bir native satıra çevrildiğinde işlem duruyor ve olay, ayar veya dönem yazılmıyor. Eksik kimlikli bir SDK yanıtında sonuç belirsiz kalıyor. Kısmi kayıtta yalnız eksik parçalar yazılıyor. Aynı worker’da paylaşılan işin sonucu tek başına başka bir çağırana başarı döndüremiyor. Her çağıran kendi güncel izninden sonra kalıcı kayıtları tekrar doğruluyor. Aynı worker son çağıranın doğrulaması bitene kadar farklı bir niyeti kabul etmiyor.
- 87. adım dönemi, olayı, ayarı veya yokluğunu, aktif hesabı, silme işini, güncel grant’i ve günlük işaretini okuyor. Son günlük gözlemi yanıt rotasında da kullanılıyor. İlk son-doğrulama sorgusu 429 dönerse kalan kanıt sorguları gönderilmiyor. Bunları da paralelleştirmek aynı hata durumundaki kota yükünü artırırdı. Toparlanmada aynı olayın zaten okunmuş satırı doğrulanıyor. Tarih ve diğer sağlık alanları boşsa Bitir yine `persisted:false` dönüyor.
- Çift Bitir ve çift açık tekrar formun mevcut kilidini kullanıyor. Ağ hatası, 429, kayıp yanıt ve geç yazmada bekleyen niyet ve action ID korunuyor. Oturumu veya erişimi kesin olarak reddeden 401/403, eski sahibin sağlık niyetini bir sonraki isteğe göndermeden mevcut yeniden doğrulama yoluna çıkıyor. Gerekirse kullanıcı açıkça yeniden dener.
- Dört yazma etrafındaki **96 okuma 40’a** indi. Ortak fiziksel yazmalar sona erdiğinde yanıta özgü taze kabul beş ek okuma getiriyor. Giriş kabulü, yazma anı, yazma sonrası ve nihai kalıcı kanıt birbirine bağlanmadı. Örneğin Terms okunurken başlayan silme, sonradan geri çekilen onam veya aynı değerlerle değiştirilmiş native satır eski bir sonuçtan anlaşılmaz. 86, tek lifecycle sayfalı bu başarılı senaryonun ölçülen bütçesidir. Platformda transaction, küresel benzersizlik ya da rollback garantisi ölçülmedi.

## Yürütme

- Onboarding ve gizlilik regresyonları 65/65 geçti. İki SDK arasındaki 11 senaryo için entity, kimlik, fiziksel yazma, function POST ve HTTP sayaçları uzlaştırıldı. Yerel süre tablosu 66 gözlem içeriyor.
- Chromium ve WebKit’in her birinde kanonik testlerin **922/928**’i geçti. Main’e ait 121 koşusunda iki motorda da **917/923** geçti. Aynı altı test başarısız oldu (`NU03`, `PU03`, `SS09`, `DU07`, `DU11`, `DU04`). Yeni `P35`, `P36`, `NA35`, `NA36`, `OV14` ve güçlendirilen `OV07`, `OV08`, `D22` iki motorda da geçti.
- Tam Foundation kapısı kırmızı kaldı. Normal koşucunun sonrasındaki 26 test grubu bağımsız yürütüldü. Her motorda 24 grup geçti. Ürün sekmeleri arasında geçişin bekleme süresi ve 320 px TR Pattern görünümünün Ay bölümü güncel main’de de aynı noktada başarısız oldu. WebKit’in Calendar grup yürütmesine verilen ek süre ilk denemede doldu, bağımsız tekrarda 40/40 kombinasyon geçti.
- Typecheck, lint, production build, Repo Health (20/20), son beş paket denetimi, bağımlılık ağacı ve npm güvenlik kontrolü geçti. Performans kapısında dokuz rota için 27 yerel örnek alındı. İlk JS 157260/165000 gzip bayt, CSS 14530/16000 gzip bayt ölçüldü. Sayfa hatası sıfır.

Kalite sonuçları, aynı main kaynağındaki karşılaştırma ve bağımsız engeller [yürütme kaydında](onboarding-cycle-finish-122/execution.json) bulunur. Canlı Full Health, Security Scan, hosted kullanıcı işlemleri ve cihaz ölçümleri bu teslimde çalıştırılmadı.

## Yayın sırası

1. Test teslimini main’e alın.
2. Base44’de eşleşen backend ve shared kaynaklarını birlikte senkronize edin. Özellikle onboarding entry, native client, Cycle erişim/uzlaştırma/adapter, worker kapısı, Terms ve Health/içerik politikası aynı sürümden gelmeli. Şema, veri taşıma veya import adımı yok.
3. Eşleşen frontend’i yayımlayın ve Buildmarker-122 / HC-121.0’ı kontrol edin. Hosted Full Health ve gerçek cihazda Bitir süresi ürün sahibinin yayın sonrası kabulündedir.
