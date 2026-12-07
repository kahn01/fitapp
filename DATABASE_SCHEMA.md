# FitApp veritabanı şeması

Bu belge, temiz Supabase kurulumu için `supabase/migrations` altındaki migration dosyalarıyla birlikte güncel tutulur. Kullanıcı verilerinin izolasyonu sorgulardaki filtrelere değil PostgreSQL Row Level Security (RLS) politikalarına dayanır.

## Tablolar

### `profiles`
- `id uuid`: `auth.users(id)` ile bire bir ilişki, birincil anahtar.
- Kimlik/profil: `email`, `full_name`, `avatar_url`, `gender`, `birth_date`.
- Ölçümler: `height_cm`, `weight_kg`, `activity_level`.
- Enerji hedefleri: `bmr`, `tdee`, `calorie_goal`, `goal_type`, `goal_percentage`.
- Makro hedefleri: `protein_goal_g`, `carbs_goal_g`, `fat_goal_g`.
- Zaman damgaları: `created_at`, `updated_at`.
- RLS: authenticated kullanıcı yalnızca `auth.uid() = id` olan profili okuyabilir, ekleyebilir ve güncelleyebilir.

### `food_logs`
- `id uuid`, `user_id uuid` (auth.users FK), `logged_at date`, `meal_type`.
- Besin tanımı: `food_name`, `brand`, `barcode`, `source`, `external_id`, `image_url`.
- Porsiyon: `serving_size`, `serving_unit`.
- Besin değerleri: `calories`, `protein`, `carbs`, `fat`, `fiber`, `sugar`, `vitamins jsonb`.
- RLS: SELECT/INSERT/UPDATE/DELETE politikalarının tamamı `auth.uid() = user_id` şartını uygular.

### `water_logs`
- `id uuid`, `user_id uuid`, `logged_at date`, `amount_ml integer`, `created_at`.
- RLS: kullanıcı yalnızca kendi su kayıtlarını okuyabilir, ekleyebilir ve silebilir.

### `favorite_foods`
- `id uuid`, `user_id uuid`, `food_name`, `external_id`, `source`.
- Porsiyon ve makrolar: `serving_size`, `serving_unit`, `calories`, `protein`, `carbs`, `fat`, `fiber`, `sugar`.
- Ek alanlar: `brand`, `image_url`, `vitamins jsonb`, `nutrients jsonb`, `created_at`.
- `nutrients` legacy alanı mevcut kurulumlarda bulunabilir; güncel uygulama `vitamins` ve ayrı makro kolonlarını kullanır.
- RLS: authenticated kullanıcı yalnızca kendi favorilerini yönetebilir.

### `daily_summaries`
- `id uuid`, `user_id uuid`, `date date`.
- Toplamlar: `total_calories`, `total_protein`, `total_carbs`, `total_fat`, `total_vitamins jsonb`, `goal_calories`.
- RLS: tüm CRUD işlemleri `auth.uid() = user_id` ile sınırlandırılır.
- Şu anki uygulama ekranları bu tabloyu kullanmaz; günlük/haftalık toplamları `food_logs` ve `water_logs` üzerinden hesaplar.

## Mikro besin kapsamı

Uygulama 14 alan izler: A, C, D, E, B1, B2, B6, B9, B12 vitaminleri; kalsiyum, demir, magnezyum, potasyum ve çinko. K vitamini ve B3 (niasin) mevcut uygulama kapsamına dahil değildir.

## Migration sırası

1. `20261207192025_fitapp_initial_schema.sql`: profiles, food_logs, daily_summaries tabloları, indeksler ve kullanıcı bazlı RLS.
2. `20261207192500_profiles_rls.sql`: profiles RLS ve izinler.
3. `20261207193330_add_water_tracking_and_food_indexes.sql`: water_logs ve ilgili indeksler.
4. `20261207200806_add_macro_goals_and_favorite_foods.sql`: makro hedefleri ve favoriler.
5. `20261207201456_complete_favorite_food_serving_fields.sql`: favori porsiyon/değer kolonlarının eski kurulumlara eklenmesi.

Temiz kurulumda migration'lar sırayla uygulanmalıdır. Üretim veritabanında değişiklik öncesi yedek alın.
