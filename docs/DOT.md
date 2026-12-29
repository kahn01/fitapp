# FitApp · Dot

## İlk kullanım

1. Telefonda [FitApp’i aç](https://fitapp-pi-eosin.vercel.app/). Hesabınla giriş yap. Profil menüsündeki [Ana ekrana ekle](https://fitapp-pi-eosin.vercel.app/install) bölümünden tarayıcına uygun adımları takip et.
2. Yetkili ELLEM hesabında [eşleştirme sayfasını](https://ellem-yks.vercel.app/fitapp) aç. İstersen karşılıklı saat paylaşımını etkinleştir. Eşleştirme kodu oluştur.
3. FitApp’te Dot bölümüne geç. **ELLEM** altında tek kullanımlık kodu 10 dakika içinde gir. Bağlantıyı iki uygulamadan da kaldırabilirsin.
4. **Bugün nasılsın?** bölümünde enerjini ve ruh hâlini kaydet. Antrenman, adım, toparlanma ve beslenme izinlerinden istediklerini aç. Her bir izin varsayılan olarak kapalıdır.
5. Örneğin “Bacaklarım yorgun, yarın 25 dakikam var. Koşu yerine hafif bir havuz planı yap.” diye yaz. Öneriyi kontrol et. İstersen tarih ve saatini değiştir. **Programıma ekle** ile kaydet.
6. **Antrenman** bölümünde o günün planından kayda başla. Yapılan antrenmanlar ve Dot’un önerileri ayrı tutulur. Bir öneriyi kaldırmak tamamladığın antrenmanı silmez.

## Antrenman ve adımlar

- Yüzme mesafesi metre, koşu ve bisiklet mesafesi kilometre olarak girilir. Havuzda her tek yön bir boydur. Birim tempo yüzmede 100 m, koşuda 1 km başına süredir. Bisiklette ortalama hız gösterilir.
- Fitness’ta bir şablon seç veya kendi hareketini ekle. Önceki setlerin yeni antrenmana işaretlenmeden gelir. Yaptığın setleri tek tek işaretle. Plank süresi saniyedir. Yeni web antrenmanları giriş yapan kullanıcı için aynı tarayıcıda bir taslak olarak saklanır. Kaydedince veya taslağı silince bu kopya kaldırılır.
- Ana sayfadaki adım sayısına dokunarak günlük toplamını girebilirsin. Antrenman geçmişindeki tarih filtresi geçmiş günleri de düzenlemeyi sağlar. Adım çubuğundaki 10.000 genel bir görsel referanstır.
- Huawei Health aktarımı [sağlık sayfasında](https://fitapp-pi-eosin.vercel.app/health) yapılır. Arşivi Huawei Gizlilik Merkezi üzerinden iste. Şifreli dosyayı önce kendin aç. Bir dosyada 32 MB, açılmış ZIP içeriğinde toplam 64 MB sınırı var. Tek kat iç içe ZIP de okunur. ZIP içinden yalnızca JSON ve CSV incelenir.
- Desteklenen kaynaklar arasında motionPathData, summaryData, bilinen spor kodları, günlük adım toplamları ve zaman damgalı steps.delta örnekleri bulunur. Toplam süre milisaniye, toplam mesafe metre kabul edilir. Cihazın yerel saat dilimi kullanılır. Farklı saat dilimlerinde kaydedilen ve birden fazla cihazdan gelen örnekleri önizlemede kontrol et. Spor başına bildirilen adım sayısı günlük toplama ikinci kez eklenmez.
- Dosyanın kendisi ve GPS rotaları tarayıcıdan çıkmaz. Yalnızca onayladığın özetler kaydedilir. Aynı günün farklı adım toplamları varsayılan olarak seçilmez. Tanınmayan dışa aktarımlar için [CSV örneği](../public/fitapp-ornek.csv) bulunur. Her satıra ya bir günlük adım toplamı ya da tek antrenman gir. Otomatik Health Kit eşitlemesi yoktur.

## Veri akışı

- Web oturumu Supabase çereziyle, mobil oturum Supabase erişim belirteciyle sunucuda doğrulanır. İstemciden kullanıcı kimliği kabul edilmez. Kullanıcıya ait sorgular RLS üzerinden yürütülür.
- Dot öneri verir. Program kayıtları kullanıcı onayıyla yazılır. Bir günde tek plan tutulur. Yeni planlar bugün dahil yedi günlük aralığa, süreye ve erişime açık ELLEM ders saatlerine göre kontrol edilir. Takvim eşlemesi Türkiye saatindedir. İzin değiştiğinde Dot altında **Eşitle** ile güncelle.
- DeepSeek’e son on mesaj, eklediğin güncel öğün görseli ve izin verdiğin özetler gider. İzinler son yedi gün içindir. Antrenman izni, gelecek yedi günün program saatleri ve spor türlerini de kapsar. Yazılı kayıt notları eklenmez. Konuşma ekran belleğindedir. İzin değiştiğinde sohbet sıfırlanır. Önceki iletiler sağlayıcıdan geri alınamaz. Sesle yazma tarayıcının tanıma hizmetini kullanabilir.
- ELLEM üzerinden kullanımda sunucu, koç isteğini DeepSeek’e iletir. İstekler ELLEM ders sohbetine yazılmaz. İki takvim arasında isteğe bağlı olarak yalnızca gün, saat ve süre paylaşılır. ELLEM bağlantısı yetkili hesapla ve günde 60 koç isteğiyle sınırlıdır.
- Demo veya eşleşmemiş cihazda hazır öneriler yerel kurallarla üretilir. Bunlar ekranda açıkça belirtilir. Ağ kesildiğinde yalnızca çevrimdışı açıklama sayfası servis çalışanı önbelleğinden açılır.

## Kurulum ve kontroller

Mevcut Supabase spor tabloları ve kullanıcıya özel erişim kuralları gereklidir. Fitness kayıtları workout_sessions, kardiyo kayıtları cardio_logs, günlük durum daily_checkins ve uyku sleep_logs tablolarını kullanır. habit_logs içinde daily_steps günlük toplamı, dot_plan ise onaylı planı saklar. Eski kardiyo sütunu kilometreyi iki ondalık basamağa yuvarladığı için gerektiğinde tam metre bilgisi notun sonunda saklanır.

Doğrudan kullanım için sunucuda DEEPSEEK_API_KEY ve isteğe bağlı DEEPSEEK_MODEL tanımlanır. Bu durumda uygulamanın oturum açabilen kullanıcıları bu hesabı kullanır. Kişisel ELLEM kurulumu için doğrudan anahtarı FitApp’te boş bırak. FITAPP_BRIDGE_SECRET iki sunucuda aynı, en az 32 bayt rastgele bir değer olmalıdır. Bu sır istemcilere dağıtılmaz. ELLEM tarafında eşleştirme tablosu, yetkili hesap ve DeepSeek erişimi gerekir.

Web için npm test, npm run lint ve npm run build çalıştır. Mobil dizininde npm run typecheck ve her platform için npx expo export çalıştır. Otomatik testler yapay sağlık kayıtları ve taklit sağlayıcı yanıtları kullanır. iOS ve Android dışa aktarımları mağaza imzalama adımını içermez.

Spor görselleri Unsplash’tan alınmıştır. [Yüzme](https://images.unsplash.com/photo-1530549387789-4c1017266635), [koşu](https://images.unsplash.com/photo-1461896836934-ffe607ba8211), [bisiklet](https://images.unsplash.com/photo-1517649763962-0c623066013b) ve [fitness](https://images.unsplash.com/photo-1517836357463-d25dfeac3438).

### Kaynaklı enerji tahminleri
- Besin aramasında USDA/Open Food Facts adayının tam makro bilgisi şarttır. Kaydedilen porsiyonun gramları, kaynak adı ve aday kimliği kayda eklenir; eksik lif ve şeker sıfır varsayılmaz. Hazır yemekler için tarif/yağ/porsiyon farklılıklarını kontrol et. Kaynak: https://fdc.nal.usda.gov/api-guide/ ve https://world.openfoodfacts.org/.
- Antrenman enerji tahmininde kilo ve süre, yürüyüş/koşu/bisiklet için varsa ortalama tempo, öteki sporlar için belirtilen seans yoğunluğu kullanılır. 2024 Adult Compendium MET kategorilerinden yaklaşık brüt (MET × 3,5 × kg / 200 × dakika) ve dinlenme payı çıkarılmış aktif enerji hesaplanır. Kalori ölçümü değildir, TDEE/kalori hedefi üzerine otomatik eklenmez. Kilo/yoğunluk/tempo eksikse tahmin NULL kalır; geçmiş kayıtlar geri doldurulmaz. Kaynak: https://pacompendium.com/adult-compendium/.

## Bağımsız ELLEM Core
Yeni bağımsız ELLEM Core bağlantısı eski YKS eşleştirmesinden ayrıdır. FitApp Dot sayfasındaki ELLEM Core kartından erişim durumunu kontrol edebilir ve iptal edebilirsin. Bağlantı yalnız yetkilendirilen FitApp hesabının beslenme ve antrenman verilerini kapsar. Sunucu belirteci hash olarak saklanır, sahibin oturum bilgileri paylaşılmaz. API sadece sınırlı, idempotent kayıt ekler; silme, değiştirme, profil veya hesap yönetimi yetkisi yoktur. Kalori/makro tahminleri kaynak ve gram bilgisiyle kaydedilir. Antrenman kcal değeri MET ve kaydedilen ağırlık/süre üzerinden hesaplanır; ölçüm veya TDEE'ye ek bir hedef değildir.
