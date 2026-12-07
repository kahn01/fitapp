# FitApp

Soft Lunar Glass temalı, modern kalori ve mikro besin takip uygulaması.

## Teknoloji
Next.js 15 · TypeScript · Tailwind CSS 4 · Framer Motion · Supabase · Recharts

## Özellikler
- Supabase Auth ile e-posta kayıt/giriş
- Profil sihirbazı ve Mifflin-St Jeor BMR/TDEE hesaplaması
- Aktivite seviyesine göre kişisel kalori hedefi
- Cut / Maintain / Bulk hedefleri ve manuel kalori ayarı
- Soft Lunar Glass, mobil uyumlu dashboard
- Faz 2: Open Food Facts + USDA besin arama ve günlük kayıt
- Faz 3: Makro/mikro besin dashboard'u ve haftalık analiz

## Geliştirme
1. `npm install`
2. `.env.example` dosyasını `.env.local` olarak kopyala.
3. Supabase URL ve publishable/anon key değerlerini ekle.
4. `npm run dev`

## Dokümanlar
- [Roadmap](./docs/ROADMAP.md)
- [Database Schema](./docs/DATABASE_SCHEMA.md)
- [Theme](./docs/THEME.md)
- [Phase 1 Setup](./docs/PHASE1_SETUP.md)

## Durum
Faz 1 başlangıç uygulaması GitHub'a eklendi ve Vercel projesine bağlandı. Gerçek kullanıcı kayıtları için FitApp'e özel Supabase projesi ve ortam değişkenleri gereklidir.
