# RC29 yerel Calendar kota regresyonu

Shinka deposunun kökünde, Node ve kilit dosyasındaki bağımlılıklar ile çalıştırılır. Kurulu SDK ile güncel çalışma ağacını sınamak için aşağıdaki komut yeterlidir. Kurulum gerekiyorsa önce `npm ci` çalıştırılır. Paketler npm önbelleğinde mevcutsa çevrimdışı kurulum için `npm ci --offline` kullanılabilir.

```sh
node scripts/measureCalendarQuota.mjs
```

Yayımdaki Calendar backend kodunun kullandığı SDK 0.8.54 ile 098 ve güncel kodu karşılaştırmak için aşağıdaki komutlar kullanılır. `f6a68d7` yerel Git nesnelerinde bulunmalıdır. Eski kaynaklar geçici dizine açılır. SDK’nın bağımlılıkları proje kilidinden gelir. npm paketine erişim gereken tek adım `npm pack` olup aynı arşiv önbellekteyse `--offline` ile de çalışır.

```sh
sdk_dir=$(mktemp -d)
npm pack --registry=https://registry.npmjs.org --pack-destination "$sdk_dir" @base44/sdk@0.8.54
tar -xzf "$sdk_dir/base44-sdk-0.8.54.tgz" -C "$sdk_dir"
ln -s "$PWD/node_modules" "$sdk_dir/node_modules"
CALENDAR_SDK_ROOT="$sdk_dir/package" node scripts/measureCalendarQuota.mjs --compare --output "$sdk_dir/physical-calls.json"
```

[Kaydedilmiş ölçüm](physical-calls.json) her işlem için fiziksel SDK ve HTTP istek sayılarının eşitliğini denetler. Ayrıntılı anahtarlar backend aşaması, kaynak kodda çağıran katman, entity ve metodu içerir. Tüm uygulama satırları sentetiktir. SDK yalnız `127.0.0.1` üzerindeki HTTP sağlayıcısına ulaşır. İstemci controller ve service, Calendar handler, native istemci, yetki, Terms, yaşam döngüsü ve kalıcı makbuz işlemleri karşılaştırılan kaynak sürümünden gelir.

Modelde kayan 60 saniyede 120 service-role isteği ve aynı anda en çok 4 istek kabul edilir. Diğer ekrandan gelen 20 okuma için yer ayrılır. Bu sayılar test varsayımlarıdır. Aktif onamı bulunan ve sonuçları tek sayfaya sığan hesapta ekleme, taşıma ve silme için üç yazma gerekir. Böylece her işlem için en çok 97 service-role okuması kalır. Kullanıcı kimlik doğrulaması, istek girişi ve çıkışı ile her yazmanın iki yanındaki doğrulamaları kapsayan en çok 8 ek çağrı kullanır. Toplam fiziksel okuma tavanı işlem başına 105, PENDING Check için 23, Continue için 79 ve APPLIED Check için 35'tir.

Paylaşılan pencere, sayfa yeniden açılıp önceki makbuzları bulduktan sonra başlar. Check ve Continue aynı pencereyi kullanır. Ekleme, taşıma ve silme ayrı pencerelerde ölçülür. Her işlemden sonra yeni controller dönemi sunucudan tekrar okur. Tarihçede önceki bir dönem ve PENDING kurulumu sırasında iki doğrulanmış eski makbuz bulunur. Başka bir senaryo gerçekten 119 ön istek göndererek aynı kotayı doldurur. Bu senaryo son tarihten hemen önce, süre dolduğunda ve açık kullanıcı eyleminden sonra gönderilen istekleri ayrı denetler.
