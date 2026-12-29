# FitApp

FitApp, beslenme, su tüketimi ve antrenman kayıtlarını web ve [mobil uygulamada](mobile/README.md) takip eder.

[Uygulamayı aç](https://fitapp-pi-eosin.vercel.app/) · [Telefona ekle](https://fitapp-pi-eosin.vercel.app/install) · [Dot ve Huawei Health kullanım kılavuzu](docs/DOT.md)

## Teknoloji
Next.js 15 · TypeScript · Tailwind CSS 4 · Framer Motion · Supabase · Recharts

## Özellikler
- Yüzme, koşu, bisiklet ve fitness takibi, hareket kütüphanesi, setler, tempo, kronometre ve antrenman geçmişi
- DeepSeek destekli Dot, ayrı veri izinleri, günlük durum kaydı ve onaylı planlar
- ELLEM ile isteğe bağlı takvim eşlemesi
- Manuel günlük adımlar ve Huawei Health ZIP, JSON ve CSV içe aktarımı
- Telefon ana ekranına kurulabilen web uygulaması
- Supabase Auth ile e-posta kayıt/giriş
- Profil oluşturma ve Mifflin-St Jeor BMR/TDEE hesaplaması
- Kişisel kalori hedefi ve Cut / Maintain / Bulk etiketleri
- Open Food Facts paketli ürün ve barkod araması
- USDA FoodData Central genel besin araması
- Porsiyona göre otomatik kalori ve makro ölçekleme
- 14 vitamin/mineral için günlük toplam ve yaş/cinsiyet referans yüzdeleri
- Kayıtlı protein ve mikro besin verisine göre API'siz, mevsimsel beslenme önerileri
- Favori besinler ve hızlı yeniden ekleme
- Makro hedefleri (protein, karbonhidrat, yağ)
- 250 ve 500 ml su ekleme ve son kaydı gerçek miktarıyla geri alma
- Son 7 gün kalori, protein ve su grafikleri
- Grafikten gün seçme, öğünleri düzenleme ve geçmiş porsiyonları yeniden ekleme

## Web demosu
Supabase değişkenleri olmadan `npm install` ve `npm run dev` komutlarını çalıştır. Günlük özette örnek verilerle başlayabilirsin. Kalori ve makro hedeflerini değiştirebilir, öğün ekleyebilir, su tüketimini takip edebilir ve antrenman kaydedebilirsin. Demo verileri sekmenin `sessionStorage` alanında kalır. Hesap menüsünden sıfırlayabilirsin.

Supabase yapılandırıldığında uygulama giriş ister. Demo verileri gerçek hesaba aktarılmaz. Gerçek kayıtlar için aşağıdaki kurulumu izle. Mevcut şema yeterlidir.

## Günlük özet
- Çubuklar yerel tarihe göre yedi günü gösterir. Daha eski bir gün seçildiğinde grafik o günle biter.
- Kayıtsız günler ortalamaya katılmaz. Su ve beslenme kayıtları ayrı değerlendirilir.
- Kalori ve makrolar öğün listesiyle aynı kayıtlardan hesaplanır. Kalan miktar yerine hedef aşımı da gösterilebilir.
- Öğün fotoğrafları kategorileri temsil eder. [Kahvaltı](https://images.unsplash.com/photo-1525351484163-7529414344d8), [öğle yemeği](https://images.unsplash.com/photo-1546069901-ba9599a7e63c), [akşam yemeği](https://images.unsplash.com/photo-1467003909585-2f8a72700288) ve [ara öğün](https://images.unsplash.com/photo-1488477181946-6428a0291777) görselleri [Unsplash lisansı](https://unsplash.com/license) kapsamındadır.

## Geliştirme
1. `npm install`
2. `.env.example` dosyasını `.env.local` olarak kopyala.
3. Supabase URL ve publishable/anon key değerlerini ekle.
4. İsteğe bağlı olarak USDA API key ekle. Key yoksa sınırlı `DEMO_KEY` kullanılır.
5. `npm run dev`
6. Testler için `npm test` çalıştır.

## Ortam değişkenleri
- `NEXT_PUBLIC_SUPABASE_URL`: Supabase proje URL'si
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase publishable/anon key
- `USDA_API_KEY`: İsteğe bağlı USDA FoodData Central anahtarı; sunucu tarafında kullanılır.

## Veritabanı
Supabase migration dosyaları `supabase/migrations` içindedir. Temiz kurulum şeması `profiles`, `food_logs`, `daily_summaries`, `water_logs` ve `favorite_foods` tablolarını ve kullanıcı bazlı RLS politikalarını oluşturur. Ayrıntı için `DATABASE_SCHEMA.md` dosyasına bak.

## Veri doğruluğu
Open Food Facts topluluk katkılı ürün verisi sunar. USDA araması genel gıda verileri içindir. Mikro besin yüzdeleri yaş/cinsiyet referans değerleridir, tıbbi öneri değildir. Bir üründe bulunmayan mikro besin verisi sıfır alım olarak yorumlanmamalıdır.

## Canlı uygulama
https://fitapp-kahn01s-projects.vercel.app
