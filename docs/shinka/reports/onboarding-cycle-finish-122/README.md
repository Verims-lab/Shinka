# Cycle Bitir · SDK okuma ve bekleme ölçümü

Karşılaştırma 11 Aralık 2026’da yapıldı. Başlangıç sürümü güncel GitHub main commit’i `60d01715379c7ca531293c3e1a00252d14dcce4a`, Buildmarker-121 / HC-120.0. Son ölçüm Buildmarker-122 / HC-121.0 kaynaklarıyla alındı. İlk tam kaydın dört fiziksel yazması, bir istemci function çağrısı ve yedi son doğrulama okuması iki sürümde de görüldü.

## Veri ve sayaç sınırları

Aynı kaynak girdileri kullanıldı. İş saati 20 Ekim 2026 12:00 UTC, kullanıcı ACTIVE, kimliği ownerA, profil ve güncel Terms kabulü hazır, zaman dilimi Europe/Istanbul. İlk dönem 1 Ekim 2026, ayarlar verildiğinde 5 ve 28 gün. Başlangıçta reset, gizlilik talebi veya silme işi yok. Kısmi ve tamamlanmış senaryolar ilk başarılı kaydın ilgili native ID ve tarihlerini devralır. Ayar satırı yalnız ayar verilirse oluşur. Verinin hazırlanması, ekranın ilk açılışı ve sonraki günlük üretimi ölçümden önce/sonradır.

İstemci servisi gerçek SDK 0.8.65 ile yalnız yereldeki onboarding function adresine POST gönderir. Bu dinleyici güncel function entry, yetki katmanları, adapter ve okuma doğrulamasını çalıştırır. Sunucunun gerçek SDK 0.8.54 sürümü de ikinci 127.0.0.1 dinleyicisine bağlanır. Her SDK çağrısı ile karşılık gelen HTTP isteği ayrı gözlenip bire bir uzlaştırılır. Sunucu SDK’sında otomatik HTTP tekrarı görülmedi. Kullanıcı veya istemcinin salt okunur toparlanma çağrıları kendi function POST’larıyla sayılır. İstek sayısı satır sayısından bağımsızdır. İki HTTP sütunu ayrı trafik bacaklarıdır. Deno’nun request→client ve Terms sürümü yapılandırma bağlantıları testte enjekte edilir. Secret okuma gecikmesi, platform içi veritabanı sorguları ve mobil ekran süresi ölçüm kapsamında değildir. Uygulama oturumu, hosted veritabanı veya fiziksel telefon kullanılmadı.

Önceki raporun aracı bu çalışmada güncel başlangıç kaynağında yeniden çalıştırıldı. Dosya SHA-256 özeti `fea7c06cbd219554c1847d2d34c861a9e16c5c2375607c84136ae177ef840ff6` ile bire bir tekrarlandı. Yeni ölçümün ilk dokuz senaryosunda entity, auth, yazma, frontend function ve backend HTTP sayaçları da bu bağımsız ilk yöntemle eşleşti. Ek iki senaryoda istemciye dönmeyen POST yanıtı ve denetimli istemci zaman aşımından sonra gelen geç kaydın etkileri ölçüldü.

## Senaryo başına maliyet

| Senaryo | Entity okuma önce → sonra | auth.me önce → sonra | Toplam okuma ve değişim | Yazma | Function POST | Backend SDK HTTP |
|---|---:|---:|---:|---:|---:|---:|
| İlk kayıt, ayarlar dolu | 122 → 76 | 17 → 10 | 139 → **86** (-38,1%) | 4 → 4 | 1 → 1 | 143 → 90 |
| İlk kayıt, ayarlar boş | 97 → 63 | 13 → 8 | 110 → **71** (-35,5%) | 3 → 3 | 1 → 1 | 113 → 74 |
| Onam ve olay hazır | 79 → 53 | 9 → 6 | 88 → **59** (-33,0%) | 2 → 2 | 1 → 1 | 90 → 61 |
| Tamamlanmış aynı istek | 31 → 27 | 1 → 2 | 32 → **29** (-9,4%) | 0 → 0 | 1 → 1 | 32 → 29 |
| İlk yazmadan önce 429, pasif kontrol | 26 → 24 | 3 → 3 | 29 → **27** (-6,9%) | 0 → 0 | 2 → 2 | 29 → 27 |
| Son okumada 429, pasif kontrol | 142 → 94 | 19 → 12 | 161 → **106** (-34,2%) | 4 → 4 | 2 → 2 | 165 → 110 |
| Form tamamen boş | 10 → 9 | 1 → 1 | 11 → **10** (-9,1%) | 0 → 0 | 1 → 1 | 11 → 10 |
| İlk günlükten sonra aynı istek | 9 → 9 | 1 → 1 | 10 → **10** (0,0%) | 0 → 0 | 1 → 1 | 10 → 10 |
| 429 sonrası kullanıcı aynı Bitir’i tekrar seçiyor | 164 → 114 | 22 → 15 | 186 → **129** (-30,6%) | 4 → 4 | 4 → 4 | 190 → 133 |
| Başarılı kaydın yanıtı kayıp | 149 → 100 | 19 → 12 | 168 → **112** (-33,3%) | 4 → 4 | 2 → 2 | 172 → 116 |
| İstemci süresi doluyor, kayıt sonra tamamlanıyor | 165 → 114 | 21 → 14 | 186 → **128** (-31,2%) | 4 → 4 | 3 → 3 | 190 → 132 |

Yazma öncesi 429 birinci Cycle profile ön kontrolüne, son 429 ise yazılar tamamlandıktan sonraki ilk dönem doğrulamasına enjekte edildi. Hatalı GET de bir denemedir. İstemci her iki durumda bildirilen iki saniye geçtikten sonra salt okunur `hydrate(cycle_intent)` ile kontrol etti. Yazma öncesi sonuç MISSING. Son doğrulamadaki hatadan sonra sonuç VERIFIED ve dört satırdan birer tane var. Açık ikinci Bitir ek bir taze kontrol ve özgün action ID ile devam etti. Ölçümde kullanıcının ikinci kararı için düşünme süresi eklenmedi. Bir POST yanıtı tamamen kaybolduğunda kabul edilmiş dört yazma salt okunur kontrolle doğrulandı. Kontrollü time-out senaryosunda ilk kontrol MISSING, geç save tamamlandıktan sonraki kontrol VERIFIED döndü. Otomatik ikinci yazma gönderilmedi. Gerçek SDK, sentetik sağlayıcının create yanıtındaki satırı ve upsert yanıtındaki records dizisini taşır. Nihai kodda makbuz sahibinin, alanların ve native ID’nin kalıcı okuma ile eşleşmesi bu yoldan da doğrulandı. Bu sıra servis sınırında yürütülür; çift tıklama ve arayüzün kendi zamanlayıcılarını Foundation içindeki OV07/OV08/OV10/OV11 ayrıca çalıştırır.

## Aşamalar ve kalan okumalar

Her senaryo için aşağıdaki aşama bütçeleri kimlik ve entity okumalarını birlikte içerir. Toparlanma bütün salt okunur hydrate çağrılarını kapsar. Açık ikinci Bitir satırında iki ayrı kayıt talebinin ortak aşama toplamları yer alır.

| Senaryo | İlk kabul | Envanter | 83–86 yazma aşamaları | Çağıranın son kabulü | 87 kanıtı | Ek rota | Toparlanma |
|---|---:|---:|---:|---:|---:|---:|---:|
| İlk kayıt, ayarlar dolu | 10 → 10 | 7 → 7 | 114 → 57 | 0 → 5 | 7 → 7 | 1 → 0 | 0 → 0 |
| İlk kayıt, ayarlar boş | 10 → 10 | 7 → 7 | 85 → 42 | 0 → 5 | 7 → 7 | 1 → 0 | 0 → 0 |
| Onam ve olay hazır | 10 → 10 | 7 → 7 | 63 → 30 | 0 → 5 | 7 → 7 | 1 → 0 | 0 → 0 |
| Tamamlanmış aynı istek | 10 → 10 | 7 → 7 | 7 → 0 | 0 → 5 | 7 → 7 | 1 → 0 | 0 → 0 |
| İlk yazmadan önce 429, pasif kontrol | 10 → 10 | 1 → 1 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 18 → 16 |
| Son okumada 429, pasif kontrol | 10 → 10 | 7 → 7 | 114 → 57 | 0 → 5 | 1 → 1 | 0 → 0 | 29 → 26 |
| Form tamamen boş | 10 → 10 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 1 → 0 | 0 → 0 |
| İlk günlükten sonra aynı istek | 10 → 10 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 |
| 429 sonrası kullanıcı aynı Bitir’i tekrar seçiyor | 20 → 20 | 8 → 8 | 114 → 57 | 0 → 5 | 7 → 7 | 1 → 0 | 36 → 32 |
| Başarılı kaydın yanıtı kayıp | 10 → 10 | 7 → 7 | 114 → 57 | 0 → 5 | 7 → 7 | 1 → 0 | 29 → 26 |
| İstemci süresi doluyor, kayıt sonra tamamlanıyor | 10 → 10 | 7 → 7 | 114 → 57 | 0 → 5 | 7 → 7 | 1 → 0 | 47 → 42 |

İki ayarın verildiği ilk kayıt. Her hücre “entity + auth.me” çağrısıdır. Dönem, olay ve ayar envanterinin bağımsız sorguları sınırlı eşzamanlı yürütülür. Aynı üç sorgu sayılmaya devam eder. Son kanıttaki günlük okuması rota kararını da besler. Her çağıran için taze kabul ve kalıcı kayıt doğrulaması devam eder.

| Aşama | 121 | 122 |
|---|---:|---:|
| İstek kabulü | 9 + 1 | 9 + 1 |
| Mevcut durum | 7 + 0 | 7 + 0 |
| Onam | 24 + 4 | 11 + 2 |
| Onam olayı | 25 + 4 | 13 + 2 |
| Ayarlar | 25 + 4 | 13 + 2 |
| Dönem | 24 + 4 | 12 + 2 |
| Yanıtı alacak kullanıcının taze kabulü | 0 + 0 | 4 + 1 |
| Son kalıcı doğrulama | 7 + 0 | 7 + 0 |
| Yanıt rotası için ek günlük | 1 + 0 | 0 + 0 |

| SDK okuması | 121 | 122 | Neden kalıyor |
|---|---:|---:|---|
| `AUTH.me` | 17 | 10 | Çağıranın güncel sunucu kimliği. Yazma öncesi ve sonrası ile her çağıranın yanıt kabulünde yeniden alınır. |
| `User.filter` | 17 | 10 | Native kullanıcı mevcudiyeti ve yetkili rol. Silinmiş kullanıcı veya istemci rolü ile işlem yapılamaz. |
| `UserTermsAcceptance.filter` | 17 | 10 | O anda sunucunun beklediği Terms sürümü için geçerli, kullanıcıya bağlı kabul. |
| `UserPrivacyRequest.filter` | 26 | 11 | İlk genel kabul, ardından sağlık verisi erişimi. Yazma öncesi/sonrası ve yanıtta silme veya geri çekme engeli. |
| `AdminTestOperation.filter` | 26 | 11 | İlk genel lifecycle ve yönlendirme kararı. Ardından değişen reset/silme işinin taze kabulde görülmesi. |
| `UserProfile.filter` | 7 | 7 | Başlangıç profilinin doğrulanması ve sağlık verisi her işlenirken aktif hesabın denetimi. |
| `UserPreferences.filter` | 1 | 1 | Kullanıcıya bağlı zaman dilimi ve onboarding rotası. |
| `UserDailyMessage.filter` | 8 | 7 | Tamamlanmış hesabı tanıma, yazma öncesinde kapanmış onboarding’i engelleme, nihai rota kanıtı. |
| `HealthDataDeletionJob.filter` | 6 | 6 | Aktif sağlık verisi silme işi sırasında erişimi/yazmayı durdurma. |
| `UserHealthConsent.filter` | 6 | 5 | İlk grant, değişmez alanlar, sürüm ve eşzamanlı geri çekilme. Bir sonraki kullanımdan önce taze doğrulama. |
| `UserHealthConsentEvent.filter` | 3 | 3 | Mevcut olay, ara adımın ve nihai kaydın doğru owner, alanlar ve satır ID’si ile doğrulanması. |
| `UserCycleSettings.filter` | 3 | 3 | Mevcut ayarları koruma, ara doğrulama ve son değer/yokluk doğrulaması. |
| `UserPeriodRecord.filter` | 2 | 2 | Başlangıçtaki dönem ve son kalıcı kaydın doğrulanması. |

İlk kayıtta başarılı okuma yanıtlarının sıkıştırılmamış sentetik JSON boyutu 9830 → 5584 bayt. Bu sayıya HTTP başlıkları ve dört yazmanın yanıt gövdeleri dahil değildir. Daha az çağrı ve daha dar alan projeksiyonlarının toplam etkisidir. Paralelleştirme veya daha küçük payload sorgu tasarrufu olarak sayılmadı.

## Yerel bekleme

Bütün senaryolarda aynı iki SDK, sabit iş saati ve backend HTTP yanıtı başına 8 ms gecikme kullanıldı. Her sürüm için temiz Node süreçlerinde üç örnek alındı. Sıra 121 → 122, 122 → 121, 121 → 122. Süre gerçek monoton saatle istemci servis çağrısının başlangıcından doğrulanmış sonuca veya beklenen reddin dönüşüne kadar ölçüldü. Retry-After için iş saati iki saniye ilerletildi. Timeout senaryosunda servis zamanlayıcısı denetimli olarak tetiklendi. Duvar saati bu iki beklemeyi içermez. Beklemelerin toplamı eşzamanlı sorgularda toplama yoluyla tahmin edilmedi. Aynı makinede proje kalite koşuları da sürdü. Zaman aralıkları bu değişken sistem yükünü içerir.

| Senaryo | 121 medyan ms (min–maks) | 122 medyan ms (min–maks) | Medyan değişimi |
|---|---:|---:|---:|
| İlk kayıt, ayarlar dolu | 2450 (2112–2798) | 1935 (1678–2518) | -21,0% |
| İlk kayıt, ayarlar boş | 1924 (1758–1989) | 1200 (906–1240) | -37,6% |
| Onam ve olay hazır | 1277 (1234–1360) | 1073 (708–1077) | -15,9% |
| Tamamlanmış aynı istek | 428 (427–498) | 430 (310–473) | 0,5% |
| İlk yazmadan önce 429, pasif kontrol | 530 (440–582) | 520 (330–549) | -1,9% |
| Son okumada 429, pasif kontrol | 2462 (2149–2607) | 1607 (1429–1800) | -34,7% |
| Form tamamen boş | 188 (160–201) | 160 (141–168) | -14,8% |
| İlk günlükten sonra aynı istek | 156 (129–182) | 172 (128–350) | 10,1% |
| 429 sonrası kullanıcı aynı Bitir’i tekrar seçiyor | 3401 (3146–3426) | 2141 (1656–2284) | -37,1% |
| Başarılı kaydın yanıtı kayıp | 2472 (2191–3596) | 1479 (1306–1566) | -40,2% |
| İstemci süresi doluyor, kayıt sonra tamamlanıyor | 2819 (2348–3765) | 1589 (1528–1698) | -43,6% |

İlk tam kaydın üç eşleştirilmiş örneğinden ikisi hızlandı. Üçüncü eşleşmede süre 2111,8 ms’den 2517,7 ms’ye çıktı. Tamamlanmış aynı istekte okuma sayısı 32’den 29’a düştü, ancak yerel medyan 427,9 ms’den 429,9 ms’ye yükseldi. Tekil kullanıcı için sabit bir hızlanma çıkarılmadı.

## Sınırlar ve yeniden çalıştırma

İlk kayıtta dört yazma için kendi hesabına işlem yapan kullanıcı her yazmadan önce ve sonra kabul edilir. Bu sekiz denetim 4 × 2 × 5 = 40 okuma gerektirir. Her seferinde ham auth.me, native User, Terms, lifecycle ve privacy yeniden doğrulanır. Eski sarmalayıcının 96 erişim okumasıyla fark 56’dır. Yeni akış her çağıran için beş okumalı son kabul ekler. Cycle içinden ve rota seçiminden birer tekrar kalkar. Net azalma 53’tür.

Bu fixture güncel kodda erişilen denetimlerin maliyetini ve ölçülen üst bütçeyi belirler. Global minimum çağrı sayısı veya Base44 tenant kotası kanıtlanmadı. Yaşam döngüsü sayfası bu kullanıcıda tek sayfadır. Uzun işlem geçmişi ek sayfa gerektirebilir. İlk genel erişim ve sağlığa özgü kabul arasında Terms okunurken bir privacy/lifecycle isteği başlayabilir. Bu zaman farkını bir önceki sonuçla kapatmak yeni engeli atlatabilir. Bir yazma öncesindeki kararı sonraki yazmaya veya yanıta taşımak da bu riski yaratır. Aynı kullanıcı için tek worker içinde eşzamanlı istekleri birleştirme, başka worker’larda benzersizlik sağlamaz.

Canlı performans ve hosted kabul bu sayıların kapsamı dışındadır. Fiziksel cihaz veya hosted gecikme ölçülmedi.

Yerel ölçüm aracı `node scripts/measureCycleFinish.mjs`. Tam Chromium Foundation koşusu aynı aracı geçerli SDK ile çalıştırır. Bu rapor için `CYCLE_SDK_ROOT` sunucunun 0.8.54 paket dizinine, `CYCLE_FRONTEND_SDK_ROOT` frontend lock’undaki 0.8.65 paket dizinine ayarlandı. Başlangıç için `CYCLE_BASELINE=1` geçildi ve `CYCLE_SOURCE` Git arşivindeki 60d0171 diziniydi. `CYCLE_OUTPUT` dosya yolu ham izi üretir. Süre deneyinde `CYCLE_DELAY_MS=8` kullanılır. Ölçümün geçici derlemesi mevcut aşama bildirimlerini gözler. Bir üretim dosyasına veya canlı ortama yazmaz.

Varsayılan Foundation kapısı için iki sürüm ayrı doğrulanır. İstemci sürümü ölçülen kaynak lockfile’ından, sunucu sürümü hem onboarding entry hem nativeClient içindeki tam npm sabitlemesinden okunur. Açık paket dizini varsa adı ve sürümü yüklemeden önce doğrulanır. Varsayılan yerel SDK sunucu sürümüyle eşleşmediğinde araç yalnız resmi arşivi npm önbelleğinden `npm pack --offline` ile geçici dizine çıkarır. 0.8.54 arşivinin SHA-256 özeti `9d278380e2077a1a7708bb74853aa0ee9f4d75551a375b017553d87ada262d72` olmalıdır. Parametresiz koşuda 0.8.54/0.8.65 çifti ile bütçeler doğrulandı. Boş önbellek ve 0.8.65 sunucu override ayrı ayrı reddedildi.

Temiz bir geliştirme veya CI makinesinde önbellek için ağ erişimi varsa bir kez `npm cache add https://registry.npmjs.org/@base44/sdk/-/sdk-0.8.54.tgz` çalıştırılır. Ardından `node scripts/measureCycleFinish.mjs` ve tam Chromium Foundation aynı çevrimdışı çözümü kullanır. Ağ erişimi olmayan makinede önceden hazırlanmış paket dizini `CYCLE_SDK_ROOT=/paketler/sdk-0.8.54/package` ile sağlanabilir. Dizinden SDK bağımlılıklarının Node tarafından çözülebilmesi gerekir. Paket sağlanamazsa kapı açık kurulum talimatı ile durur.

[121 ham iz ve sürüm bilgisi](before.json) · [122 ham iz ve sürüm bilgisi](after.json) · [66 yerel süre örneği](timing.json) · [Önceki 121 ölçümü](../onboarding-cycle-finish-121/README.md)
