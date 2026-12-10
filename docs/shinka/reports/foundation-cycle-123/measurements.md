# Cycle Bitir · 121 → 122 → 123

İlk tam Bitir kaydı **139 → 86 → 86 okuma** yaptı. Son sürümde 76 entity okuması, 10 `auth.me`, dört yazma ve ayrı bir frontend function POST gözlendi. Dört yazmanın iki tarafındaki taze yetki denetimleri 40 okuma, son kalıcı doğrulama yedi okumadır. İlk günlük zaten varsa 123, doğrulanmış kapanıştan sonra tercihlere gitmeden **9 okumada** döndü. İlk kaydın başarılı okuma yanıtları **9830 → 5584 → 5251 bayt** oldu. 86 bu sentetik kullanıcı için ölçüldü. Global minimum bilinmiyor.

## Eşleştirme ve sayım

121 kaynağı `60d01715379c7ca531293c3e1a00252d14dcce4a`, 122 kaynağı `ce670498d8864ef55344f8d70ae71b287e5fb096`. `9fc94b62cead7bda99797ecbabcd4acee9586d69` merge commit’inin ağacı 122 ile aynıydı. Sürüm dizisi Buildmarker-121 / HC-120.0, Buildmarker-122 / HC-121.0 ve Buildmarker-123 / HC-122.0. Aşağıdaki SHA-256 üretim ve fixture kaynaklarını kapsar. Ölçüm aracının kaynakları bu özete dahil değildir.

| Sürüm | Kaynak modül | SHA-256 |
|---|---:|---:|
| 121 | 82 | `589ea47ccb4368c3274194969e4e9f47f79f65591e66dea6727d4dfc8f90a819` |
| 122 | 83 | `27715d0fddcf98a1aa5a15ff682688b1f777342ab73fbdda0be8fe5dc54c4838` |
| 123 | 83 | `87c49f5f4b9acc6a5605d1be55e4247f20a52c697f8130b60de650cc40b94294` |

Her sürümde aynı 11 niyet, önceki native kayıtlar, 20 Ekim 2026 12:00 UTC iş saati, Europe/Istanbul ve aynı SDK’lar kullanıldı. İstemcinin gerçek 0.8.65 SDK’sından gözlenen POST’lar yerel function dinleyicisine, buradan gerçek onboarding entry ve sunucu 0.8.54 SDK’sı üzerinden sentetik entity dinleyicisine gitti. `filter` bir çağrıdır, dönen satır sayısından bağımsızdır. Backend HTTP sayısına kimlik, entity okuma ve yazma denemeleri dahildir. Frontend POST ayrı bacaktır. Başarısız GET de sayılır. Okuma yanıt baytları başarılı `me` ve `filter` yanıtlarının sıkıştırılmamış UTF-8 JSON gövdeleridir. Hata gövdesi, yazma yanıtı, HTTP başlığı ve istemciye dönen function yanıtı bu sütunun dışındadır.

İlk iki sürümün arşivlenmiş ham izleri güncel çalışmada tekrar üretildi. 11 senaryoda kaynak parmak izi, tüm çağrı satırları, aşama/işlem/SDK/HTTP dağılımı ve sonuçlar eşleşti. 121’in referansı, 122 ölçüm aracıyla `CYCLE_SOURCE` 121 git arşivine verilerek ve `CYCLE_BASELINE=1` seçilerek çalıştırıldı. 122 kendi aracının kendi bütçeleriyle yürüdü. [Arşivlenmiş 121 izi](../onboarding-cycle-finish-122/before.json) · [Arşivlenmiş 122 izi](../onboarding-cycle-finish-122/after.json) · [123 ham çağrı ve yanıt sonuçları](cycle-123.json)

| Senaryo | Entity okuma | `auth.me` | Toplam okuma | Yazma¹ | Function POST¹ | Backend HTTP | Okuma yanıtı (bayt) |
|---|---:|---:|---:|---:|---:|---:|---:|
| İlk kayıt, iki ayar dolu | 122 → 76 → 76 | 17 → 10 → 10 | 139 → 86 → 86 | 4 | 1 | 143 → 90 → 90 | 9830 → 5584 → 5251 |
| İlk kayıt, ayarlar boş | 97 → 63 → 63 | 13 → 8 → 8 | 110 → 71 → 71 | 3 | 1 | 113 → 74 → 74 | 7769 → 4451 → 4229 |
| Onam ve olay hazır | 79 → 53 → 53 | 9 → 6 → 6 | 88 → 59 → 59 | 2 | 1 | 90 → 61 → 61 | 7392 → 4417 → 4047 |
| Tamamlanmış aynı isteğin tekrarı | 31 → 27 → 27 | 1 → 2 → 2 | 32 → 29 → 29 | 0 | 1 | 32 → 29 → 29 | 4025 → 2596 → 2300 |
| Yazmadan önce 429 + durum kontrolü | 26 → 24 → 24 | 3 → 3 → 3 | 29 → 27 → 27 | 0 | 2 | 29 → 27 → 27 | 2148 → 2144 → 2144 |
| Son doğrulamada 429 + durum kontrolü | 142 → 94 → 94 | 19 → 12 → 12 | 161 → 106 → 106 | 4 | 2 | 165 → 110 → 110 | 11818 → 7075 → 6705 |
| Sağlık alanları boş | 10 → 9 → 9 | 1 → 1 → 1 | 11 → 10 → 10 | 0 | 1 | 11 → 10 → 10 | 922 → 920 → 920 |
| İlk günlükten sonra aynı istek | 9 → 9 → 8 | 1 → 1 → 1 | 10 → 10 → 9 | 0 | 1 | 10 → 10 → 9 | 1170 → 1170 → 937 |
| 429 sonrası aynı Bitir ile açık tekrar | 164 → 114 → 114 | 22 → 15 → 15 | 186 → 129 → 129 | 4 | 4 | 190 → 133 → 133 | 13206 → 8952 → 8619 |
| Başarı yanıtının kaybı | 149 → 100 → 100 | 19 → 12 → 12 | 168 → 112 → 112 | 4 | 2 | 172 → 116 → 116 | 12823 → 7762 → 7244 |
| Zaman aşımı ve geç tamamlanan kayıt | 165 → 114 → 114 | 21 → 14 → 14 | 186 → 128 → 128 | 4 | 3 | 190 → 132 → 132 | 14051 → 8986 → 8468 |

¹ Yazma ve function POST sayıları üç sürümde de aynıdır. Kısmi kayıtta yalnız eksik iki satır yazıldı. Tamamlanmış isteğin tekrarında sıfır yazma oldu. Son kontrolde 429, kayıp yanıt ve geç tamamlanma yollarında `hydrate(cycle_intent)` salt okunur kaldı. Otomatik ikinci yazma gözlenmedi. 429 sonrası açık tekrar özgün action ID’yi kullandı. Aynı senaryoda sonuç ve son satır sayıları her üç sürümde eşleşti.

## Aşamalar ve sınırlar

| İlk tam kaydın aşaması | 121 okuma | 122 okuma | 123 okuma |
|---|---:|---:|---:|
| İstek kabulü | 10 | 10 | 10 |
| Mevcut kayıt envanteri | 7 | 7 | 7 |
| Onam | 28 | 13 | 13 |
| Onam olayı | 29 | 15 | 15 |
| Ayar | 29 | 15 | 15 |
| Dönem | 28 | 14 | 14 |
| Çağırana özgü son kabul | 0 | 5 | 5 |
| 87. adımın kalıcı doğrulaması | 7 | 7 | 7 |
| Ek rota | 1 | 0 | 0 |

123 baştaki `UserDailyMessage.filter` çağrısını profil kontrolünden sonra, `UserPreferences.filter` öncesinde yapar. Bu okumanın tanı aşaması `ONBOARDING_DAILY_READ` oldu. 121 ve 122’de aynı okuma bir önceki `ONBOARDING_PREFERENCES_READ` etiketini taşıyordu. Ölçüm aracı bu günlük okumasını başlangıçta `entry`, Cycle kalıcı kayıt aşamalarından sonraki günlük okumasını `route` olarak sınıflandırır. Bu etiket değişikliği ek SDK veya HTTP çağrısı oluşturmadı. Kapanmış form aynı `409 ONBOARDING_ALREADY_SAVED` ile sonuçlandı. Tek fark tercih okumasının tamamen kalkmasıydı. Diğer on senaryoda 122 ve 123 aşama başına okuma/yazma sayıları eşleşti. İlk kayıttaki 333 baytlık azalma, grant, olay, ayar ve dönem okumalarında native kimlik, sahiplik ve iş alanları korunarak sorgu projeksiyonundan gereksiz platform metadatasının çıkarılmasından geldi.

İlk tam kayıt için entity başına başarılı okuma yanıtları aşağıdadır. Dar alan seçimi onamın iş zamanını, sürümünü, sahip alanını ve native satır kimliğini korur.

| SDK metodu | 121 → 122 → 123 okuma | 121 → 122 → 123 bayt |
|---|---:|---:|
| `AUTH.me` | 17 → 10 → 10 | 782 → 460 → 460 |
| `User.filter` | 17 → 10 → 10 | 527 → 310 → 310 |
| `UserPrivacyRequest.filter` | 26 → 11 → 11 | 52 → 22 → 22 |
| `AdminTestOperation.filter` | 26 → 11 → 11 | 52 → 22 → 22 |
| `UserTermsAcceptance.filter` | 17 → 10 → 10 | 3757 → 2210 → 2210 |
| `UserProfile.filter` | 7 → 7 → 7 | 2653 → 757 → 757 |
| `UserDailyMessage.filter` | 8 → 7 → 7 | 16 → 14 → 14 |
| `UserPreferences.filter` | 1 → 1 → 1 | 233 → 233 → 233 |
| `HealthDataDeletionJob.filter` | 6 → 6 → 6 | 12 → 12 → 12 |
| `UserHealthConsent.filter` | 6 → 5 → 5 | 1012 → 810 → 662 |
| `UserHealthConsentEvent.filter` | 3 → 3 → 3 | 360 → 360 → 286 |
| `UserCycleSettings.filter` | 3 → 3 → 3 | 264 → 264 → 190 |
| `UserPeriodRecord.filter` | 2 → 2 → 2 | 110 → 110 → 73 |

- `P37` iki güvenlik anını ayırır. Mevcut günlük sağlık envanterini kapatır. İlk sorgudan sonra başka bir worker günlük kaydını oluşturursa kapının içindeki ikinci sorgu onu yakalar. Her iki durumda sağlık envanterinde sıfır okuma ve sıfır yazma gerçekleşir. Tamamlanmış hesap için tercih okuması kaldırılabilir. Açık formun saat dilimi ve hazır profil doğrulaması tercihleri gerektirir.
- Salt-okunur toparlanmada da ilk günlük varsa grant okunmaz. Sentetik karşı örnekte grant okunurken bir günlük oluşturulduğunda ikinci günlük sorgusu `ONBOARDING_ALREADY_SAVED` döndürdü. Dönem, olay ve ayar okunmadı. Grant’in eksik olduğu yol tek günlük ve tek grant sorgusuyla `MISSING` döndürdü. Bir günlük sonucunu bu üç yolda yeniden kullanmak, bu iki zaman noktasından birini kaçırır.
- İlk onamın SDK yanıtındaki native ID sonraki kalıcı okumaya bağlanır. Aynı alanlarla başka ID gelirse `P35` aşağı akış yazmalarını durdurur. Diğer envanter sorgusu sürerken mevcut olayın kimliğini değiştiren kısmi kayıt deneyinde iki olay okuması çakışmayı saptadı ve yazma yapılmadı. Ara doğrulamayı SDK yanıtıyla değiştirmek veya tüm son kanıtı ilk envanterden kullanmak bu kontrolü ortadan kaldırır.
- Aynı worker’da eşleşen iki istek ortak yazmayı paylaşır. `P36` ikinci çağıranın hesabı değiştiğinde ona ilk çağıranın cevabını vermeyi engeller. Her yazma öncesi ve sonrası `auth.me`, native User, geçerli Terms, lifecycle ve sağlık gizliliği yeniden okunur. `NA35` ve `NA36` oturum/Terms değişimi, silme, reset ve geri çekmeyi sınar. Yazma sırasında veya son yanıttan önce başlayan erişim kısıtını önceki kabulden çıkarmak mümkün değildir. Son yedi okuma dönem, olay, ayar veya yokluğu, ACTIVE profil, silme işi, onam ve ilk günlüğü doğrular. Çok sayfalı lifecycle geçmişi ölçülen fixture’dan daha maliyetli olabilir.

## Yerel süreler

Tabloda istemci servis çağrısı ile doğrulanmış sonuç veya beklenen ret arasındaki monoton saat ölçümleri yer alır. Her hücre medyan (en az–en çok) milisaniyedir. Her sürüm ve senaryo için üçer gözlem, toplam 99 ölçüm alındı. Üç turda sürüm sırası 121/122/123, 122/123/121, 123/121/122 şeklinde döndürüldü. Her sürüm her turda yeni bir Node sürecinde ölçüldü. Her backend HTTP yanıtına aynı 8 ms gecikme eklendi. Retry-After iş saatinde iki saniye ilerletildi. Timeout tetikleyicisi ve kullanıcı karar süresi gerçek bekleme olarak ölçülmedi. Foundation ve kalite işleri aynı makinede çalışıyordu. İlk tam kayıtta 122 ve 123 süre aralıkları kesişiyor. Kapanmış formun medyanı 100,2 ms’den 93,5 ms’ye indi. Daha dar projeksiyonun hız üzerindeki etkisini bu örnek sayısıyla ayırmak mümkün değildir. Hosted ekran veya telefon süresi ölçülmedi.

| Senaryo | 121 ms | 122 ms | 123 ms |
|---|---:|---:|---:|
| İlk kayıt, iki ayar dolu | 1512,0 (1467,6–1512,6) | 917,7 (913,3–1003,0) | 913,5 (886,7–1005,6) |
| İlk kayıt, ayarlar boş | 1138,5 (1115,6–1163,6) | 717,5 (695,5–736,4) | 712,1 (703,2–747,2) |
| Onam ve olay hazır | 904,5 (904,0–922,7) | 591,7 (572,0–609,8) | 597,1 (585,4–599,8) |
| Tamamlanmış aynı isteğin tekrarı | 321,4 (317,6–331,5) | 267,7 (261,0–289,6) | 274,6 (264,2–276,1) |
| Yazmadan önce 429 + durum kontrolü | 288,9 (276,1–292,6) | 267,3 (255,9–283,6) | 265,8 (264,0–275,1) |
| Son doğrulamada 429 + durum kontrolü | 1622,3 (1621,2–1655,4) | 1086,4 (1051,3–1094,0) | 1046,6 (1037,0–1068,5) |
| Sağlık alanları boş | 111,5 (109,9–112,2) | 102,1 (100,4–107,8) | 102,3 (101,4–104,6) |
| İlk günlükten sonra aynı istek | 102,0 (99,9–109,1) | 100,2 (94,5–101,9) | 93,5 (93,2–96,1) |
| 429 sonrası aynı Bitir ile açık tekrar | 1899,0 (1814,0–1911,8) | 1293,0 (1256,0–1332,6) | 1299,0 (1284,6–1301,4) |
| Başarı yanıtının kaybı | 1692,1 (1646,4–1713,7) | 1125,8 (1120,3–1125,8) | 1117,7 (1076,9–1123,0) |
| Zaman aşımı ve geç tamamlanan kayıt | 1850,8 (1837,8–1877,8) | 1270,6 (1226,3–1306,4) | 1263,3 (1242,6–1276,8) |

[99 yerel süre örneği](times.json)
