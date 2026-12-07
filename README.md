# FitApp

Soft Lunar Glass temalı, mobil uyumlu kalori, makro, mikro besin ve su takip uygulaması.

## Teknoloji
Next.js 15 · TypeScript · Tailwind CSS 4 · Framer Motion · Supabase · Recharts

## Özellikler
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
- RLS korumalı, kalıcı su takibi (250 ml kayıtlar)
- Son 7 gün kalori, protein ve su grafikleri
- Mobil uyumlu Soft Lunar Glass arayüzü

## Geliştirme
1. `npm install`
2. `.env.example` dosyasını `.env.local` olarak kopyala.
3. Supabase URL ve publishable/anon key değerlerini ekle.
4. İsteğe bağlı olarak USDA API key ekle. Key yoksa sınırlı `DEMO_KEY` kullanılır.
5. `npm run dev`
6. Testler: `npm test`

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
