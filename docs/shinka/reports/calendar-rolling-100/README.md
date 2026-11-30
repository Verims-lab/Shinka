# RC33 · Calendar ardışık kullanım ölçümü

Her satır tek sürekli koşudur. Tarihçede önceki bir dönem ve tamamlanmış makbuzlar bulunur. İlk akış önceden PENDING kalmış taşıma makbuzunu açar, Check ve gerektiğinde Continue kullanır, yeniden açarak aynı ID ile taşınmış dönemi okur, siler ve yeniden açarak yokluğunu doğrular. İkinci akış eklemeden başlar ve aynı yeniden okumalarla taşıma ve silmeyi tamamlar. Her iki akış da önceki dönemi ve tarihsel makbuzları başlangıç kopyalarıyla karşılaştırır.

| SDK 0.8.54, fiziksel HTTP denemesi | 099 | 100 | Calendar HTTP 429, 099 → 100 |
|---|---:|---:|---:|
| Uygulama açılışı ve arka plan okumaları, bekleyen taşıma → silme | 567 | 464 | 4 → 3 |
| Uygulama açılışı ve arka plan okumaları, ekle → taşı → sil | 769 | 637 | 5 → 4 |
| Ek 20 okuma ile stres, bekleyen taşıma → silme | 458 | 422 | 3 → 3 |
| Ek 20 okuma ile stres, ekle → taşı → sil | 682 | 583 | 5 → 4 |

Uygulama matrisinde gerçek `applicationSession` ve `onboarding.hydrate` girişleri tamamlanmış sentetik kullanıcının Calendar rotasına erişimini doğrular. Uygulamanın oturum isteklerini birleştiren kodu görünürlük, odak ve 60 saniyelik periyodik kontrolü yönetir. Calendar odağı, periyodik okuması ve açık kullanıcı eylemleri üretim controller’ından geçer. Yeniden açma adımları aynı oturumda yeni Calendar controller’ı kurar. Pasif Home/Pattern sekmeleri görünür olmadıklarında periyodik okuma yapmaz. 100 koşularında toplam 464 ve 637 SDK denemesinin sırasıyla 34 ve 40’ı oturum/hydrate kapsamındadır. Tüm oturum ve hydrate sonuçları geçerli sahip, güncel Terms ve tamamlanmış onboarding ile doğrulandı. [Uygulama ölçümü](app-physical-calls.json)

Stres matrisi, Calendar açıkken ikinci bir sentetik sahibin tercihleri için 20 ek SDK okumasını aynı pencerede başlatır. Bu sayı bir yük varsayımıdır. Aynı koşumda 099’un yavaş açılışının hemen arkasındaki odak olayı iki senaryoda 36 ve 35 ek çağrı üretti. 100’de her ikisi de sıfırdı. İlk ölçümde 100 için 422 ve 585 çağrı gözlendi. Tabloda son protokol uyumluluk düzeltmesinden sonra alınan örnek yer alır. Eşzamanlı fiziksel isteklerin ulaşma sırası, pencere sınırındaki kabul/red sayısını etkileyebilir. [Stres ölçümü](physical-calls.json)

Her koşuda tek bir loopback sağlayıcısı 60 saniyelik kayan pencerede en çok 120 service-role isteğini ve aynı anda dört etkin isteği kabul eder. Auth okumaları ayrıca sayılır. Fiziksel SDK HTTP denemelerinin tümü toplamda yer alır. Uçtan uca Calendar 429 sayısı ve SDK sınırındaki 429 sayısı JSON’da ayrıdır. Bunlar yerel model sonuçlarıdır. Hosted kota kapsamı ve kullanıcı gecikmesi için platform ölçümü gerekir.

Sayaç ilk okumadan önce açılır ve akış boyunca sıfırlanamaz. Sanal saat, SDK yanıtının ulaşması için 25 ms ve backend/istemcinin bildirdiği beklemeler kadar ilerler. Normal işlemler arasına bekleme yerleştirilmez. Yalnız bildirilen süre dolduktan sonra açık kullanıcı eylemiyle aynı işlem sürdürülür. Kontroller makbuzun tekliğini, özgün action ID’yi, tam uygulanan fiziksel yazma sayısını ve zamanlayıcının yazma başlatmadığını doğrular.

Kurulu SDK ile iki güncel matrisi ve RC29’u tek komutla çalıştırabilirsiniz.

```sh
node scripts/measureCalendarQuota.mjs
```

099 kaynak commit’i `740c324` ile karşılaştırma için geçici SDK dizinini hazırlayıp iki komutu çalıştırın. [099 SDK kurulumu](../calendar-quota-099/README.md)

```sh
CALENDAR_SDK_ROOT="$sdk_dir/package" node scripts/measureCalendarQuota.mjs --app-rolling-compare --output "$sdk_dir/app-physical-calls.json"
CALENDAR_SDK_ROOT="$sdk_dir/package" node scripts/measureCalendarQuota.mjs --rolling-compare --output "$sdk_dir/physical-calls.json"
```
