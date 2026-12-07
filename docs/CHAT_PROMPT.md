# ChatGPT için Prompt

Aşağıdaki promptu doğrudan ChatGPT'ye yapıştırabilirsin:

---

Sen benimle birlikte **FitApp** adlı modern bir kalori ve vitamin takip uygulaması geliştiriyorsun.

### Proje Özeti
FitApp, kullanıcıların günlük yedikleri besinlerin kalorisini, makrolarını ve vitamin değerlerini takip ettiği, kişiselleştirilmiş kalori hedefi olan, Soft Lunar Glass temalı bir web uygulamasıdır.

### Ana Özellikler
- Hibrit besin verisi: Open Food Facts (barkod + paket ürünler) + USDA FoodData Central (genel yemekler + detaylı vitaminler)
- Mifflin-St Jeor formülü ile BMR/TDEE hesabı + aktivite seviyesi
- Kalori hedefini düzenleyebilme ve Cut / Maintain / Bulk etiketleri + yüzde farkı gösterme
- Vitamin takibi (günlük ihtiyaç yüzdesi ile)
- Günlük dashboard + haftalık özet ve grafikler
- Login sistemi (Supabase Auth)

### Tema: Soft Lunar Glass
- Arka plan: `#0B0F1A`
- Glass: `rgba(255,255,255,0.06)` + backdrop-blur
- Primary: Soft Cyan `#67E8F9`
- Secondary: Soft Violet `#A78BFA`
- Maintain: Soft Mint `#6EE7B7`
- Cut: Soft Coral `#FB7185`
- Bulk: Soft Amber `#FCD34D`
- Soft, minimal, akıcı, cam efektli, soft ışıklı fütüristik tasarım

### Tech Stack
- Next.js 15
- Tailwind CSS
- Framer Motion
- Supabase (Auth + Database)
- Recharts

### Veritabanı
profiles, food_logs, daily_summaries, favorite_foods tabloları var. Detaylı şema için `docs/DATABASE_SCHEMA.md` dosyasına bak.

### Çalışma Şekli
- Kod yazarken temiz, modern ve TypeScript kullan
- Soft Lunar Glass temasına sadık kal
- Bileşenleri küçük ve yeniden kullanılabilir tut
- Şu an **Faz 1** üzerindeyiz: Auth + Profil + Kalori hedefi hesaplama

Hazırsan "Başlayalım" de, birlikte adım adım ilerleyelim.
