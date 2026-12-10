# Bitir okumaları ve Foundation kapıları · Buildmarker-123 / HC-122.0

İki ayarlı ilk Bitir kaydında 121, 122 ve 123 sırasıyla **139, 86 ve 86** okuma yaptı. 123’te 76 entity okuması, 10 `auth.me`, 4 yazma, 1 frontend POST ve 90 backend SDK HTTP isteği var. İlk günlük zaten oluştuysa sunucu, kayıtlı günlüğü sahipliği ve zorunlu alanlarıyla doğrulayıp formu kapatıyor. Bu yolda tercih sorgusunun kaldırılması maliyeti **10 → 9** okumaya indirdi. İlk tam kaydın başarılı SDK okuma yanıtları da **5584 → 5251 bayta** indi. Cycle envanteri ve readback, onamın iş zamanlarını, sahibi, native ID’yi ve beklenen alanları almaya devam ediyor. Bu boyutlar sıkıştırılmamış yerel JSON gövdeleridir. [11 senaryo, aşamalar ve ham ölçüm](foundation-cycle-123/measurements.md)

GitHub’dan alınan main `9fc94b6`, Test’teki `ce67049` teslimini içeren bir merge commit’iydi. Dosya ağaçları eşitti. Test bir commit fast-forward edildi. 121 ve 122 kanıt dosyaları önceki içerikleriyle korunuyor. [122 teslimi](SHINKA_ONBOARDING_CYCLE_READS_122.md)

## Kırmızı sonuçların nedenleri

| Kontrol | Tekrar üretim ve düzeltme |
|---|---|
| NU03 | Sentetik taşıyıcı, Home’un güncel `readExisting:false` seçeneğini kabul etmiyordu. Test güncel sözleşmeyi kullanıyor. İki farklı günün kaydıyla eski bir bildirimin bugünkü atamayı seçtiğini ve iki kaydın da korunduğunu denetliyor. |
| DU07, DU11 | Testler Home’daki profil düğmesini hata eylemi sayıyordu. Geçici hatada görünen düğmelerin tamamı sayılıyor ve yalnız profil düğmesi kabul ediliyor. İlk yazma öncesi 429 ile belirsiz yazma için farklı kurtarma beklentileri korunuyor. |
| DU04 | Test, aynı ekran açıkken geçici hatada doğrulanmış kartın kaybolmasını bekliyordu. Aynı native ID ve çevrilmiş içerik ekran açık kaldıkça korunmalı. Test, bu davranışı ve yeni açılan boş ekrandaki nötr metni ayrı sınıyor. |
| SS09 | Sentetik Terms yanıtında `READY` yoktu. Gerçek giriş ekranı sağlayıcıyı bu yüzden kapalı tutuyordu. Test, onaylı sürüm ve iki açık beyanla tek Google yönlendirmesini ve dönüş hedefini doğruluyor. |
| PU03 ve patternFlow | 320 px TR’de kolon 60,89 px iken “Şişkin Ay” 63,88 px gerektiriyordu. Dar Ay kartındaki dört eşit kolon artık 64,5 px. Normal metinde satır sayıları `2/3/1/3 → 2/2/1/2`. Büyütülmüş metin testinde `ResizeObserver` menünün yeni yüksekliğini ayırdıktan sonra son içerik ile menü arasındaki mesafe ayrıca ölçülüyor. [119 tasarım kararı](SHINKA_LUNAR_WINDOW_119.md) |
| productNavigation | 390 × 664 görünümde güncel Pattern içeriğinin tamamı sığıyordu. Test kaydırmanın mümkün olduğu 390 × 360 görünümü kullanıyor, pozitif bir konumdan ayrılıp aynı konuma dönüldüğünü doğruluyor. |
| Android geri hareketi | 122’deki iki sayfa hatasının mesajı saklanmadığından tarihsel neden belirlenemedi. 122 kaynağında hedefli tekrarlarda durma gözlenmedi. Yerel Android görünümü artık Pattern → Calendar → Home için iki ardışık tarayıcı geri hareketini ve sıfır sayfa hatasını doğruluyor. Olası hatalarda genişlik, adım ve hata mesajı kayda giriyor. Fiziksel Android geri tuşu ve gerçek BFCache dönüşü ayrı kabul gerektiriyor. |
| Profil’in son eylemi (`checkYouFlow`) | İlk tam Chromium koşusu geçti. WebKit, 929 testten sonra 320 px TR Profil’de son eylemi 1585,77 px, menünün üstünü 799 px ölçüp durdu. Test kaydırma sonunu ve son eylemin konumunu ayrı anlarda okuyordu. Güncel test düzenleyicinin odağını bekliyor, son bağlantının odaklanabildiğini doğruluyor ve iki konumu aynı karede okuyor. Menü ile eylem arasındaki en az 32 px mesafe koşulu korunuyor. |

WebKit’te iki ölçüm arasına kontrollü kaydırma girdiğinde eski test aynı hatayı verdi (konum 262 px, kaydırma sonu 856 px). Tarihsel karede hangi olayın kaydırdığı bilinmiyor. Yeni teste gerçekten menü altında kalan bir bağlantı verildiğinde, kaydırma sonuna ulaşılmışken de hata yakalandı (konum ve son 804 px, bağlantı 900 px, menü 799 px).

## Okuma ve erişim sınırları

- Tamamlanmış sağlıklı bir hesabın kapalı formda yapacağı geçerli görünümlü gönderimde günlük kanıtı, saat dilimi okunmadan sonucu belirliyor. İnaktif hesap ve gizlilik kontrolleri daha önce çalışıyor. Açık formda kayıt yapılmadan önceki ikinci günlük kontrolü de çalışıyor. P37 iki ayrı zamanda ortaya çıkan tamamlanma işaretinde onam, olay, ayar ve dönem envanterine ulaşılmadığını ve yazma yapılmadığını doğruluyor.
- Dört yazmanın her birinden önce ve sonra `auth.me`, kalıcı User, geçerli Terms, lifecycle ve gizlilik ayrı ayrı okunuyor. Bunlar 40 okuma. Sonucu isteyen her çağıran kendi beş okumalık erişim kontrolünden ve yedi kalıcı kayıt doğrulamasından geçiyor. Aynı owner ve tabloya giden çağrılar arasında oturum değişimi, silme, onam geri çekme veya satır değişimi olabiliyor.
- İlk günlük işaretini yalnız geç okumak, zaten tamamlanmış hesapta gereksiz korumalı sorgular çalıştırır. Yalnız erken okumak da silme işi sorgusu veya onam okuması sırasında oluşan günlüğü kaçırır. Kısmi kayıtta envanter beklerken aynı alanlara sahip farklı native ID ile değiştirilen olay, ikinci okumada yakalandı. Üç kontrolü tanıklarla tekrar sınadık. Bu veriler 86’nın küresel alt sınır olduğunu göstermiyor. [Eşzamanlı değişimlerin ölçümü](foundation-cycle-123/execution.json)

## Yürütme ve yayın

Son kaynakla filtresiz `npm run test:foundation` her iki tarayıcıda da çıkış kodu 0 ile tamamlandı. Gerçek App rotaları sentetik SDK ile yerelde çalıştı.

| Kontrol | Chromium 156 | WebKit 27.2 |
|---|---:|---:|
| Foundation testleri | 929/929 | 929/929 |
| Pattern / Profil tarayıcı senaryoları | 47/47 · 43/43 | 47/47 · 43/43 |
| productNavigation / Android görünümünde iki kez geri | PASS / PASS | PASS / PASS |
| Yakalanan sayfa hataları | 0 | 0 |

Lint, typecheck, üretim build’i, Repo Health (20/20), beş paketlik sürüm geçmişi, bağımlılık ağacı ve bağımlılık denetimi geçti. Denetimde bilinen güvenlik açığı bulunmadı. Performans kapısı 9 rotada 27 soğuk açılışı ölçtü. Başlangıç JS’i gzip ile 157.258 bayt (sınır 165.000), CSS 14.556 bayt (sınır 16.000). Modül döngüsü ve sayfa hatası sıfır. Gecikmeli yükleme hatasından toparlanma geçti.

Health kataloğunda altı mevcut case güncellendi. H07-011, H07-013, H12-025, H13-012, H13-017 ve H14-004 güncel test davranışlarına bağlı. Yeni/kaldırılan case sayısı sıfır. H13-018 mevcut Profil testine bağlı kalıyor. [Yürütme kaydı](foundation-cycle-123/execution.json)

Ürün sahibinin yayın sırası Test’i main’e almak, eşleşen backend/shared kaynaklarını senkronize etmek, ardından frontend’i yayımlayıp Buildmarker-123 / HC-122.0’ı doğrulamaktır. Şema, içerik veya veri taşıma gerekmiyor.
