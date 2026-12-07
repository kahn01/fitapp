# FitApp — Database Schema (PostgreSQL / Supabase)

## 1. profiles

| Kolon | Tip | Açıklama |
|------|-----|---------|
| id | uuid (PK) | auth.users ile aynı |
| email | text | |
| full_name | text | |
| avatar_url | text | |
| gender | text | male / female |
| birth_date | date | |
| height_cm | numeric | |
| weight_kg | numeric | |
| activity_level | text | sedentary, light, moderate, active, very_active |
| bmr | integer | Mifflin-St Jeor |
| tdee | integer | |
| calorie_goal | integer | Kullanıcının seçtiği hedef |
| goal_type | text | cut / maintain / bulk |
| goal_percentage | numeric | TDEE'ye göre % fark |
| created_at | timestamptz | |
| updated_at | timestamptz | |

## 2. food_logs

| Kolon | Tip | Açıklama |
|------|-----|---------|
| id | uuid (PK) | |
| user_id | uuid (FK) | |
| logged_at | date | |
| meal_type | text | breakfast, lunch, dinner, snack |
| food_name | text | |
| brand | text | nullable |
| barcode | text | nullable |
| source | text | openfoodfacts / usda / custom |
| external_id | text | |
| serving_size | numeric | |
| serving_unit | text | g, ml, piece |
| calories | numeric | |
| protein | numeric | |
| carbs | numeric | |
| fat | numeric | |
| fiber | numeric | nullable |
| sugar | numeric | nullable |
| vitamins | jsonb | Tüm vitaminler |
| image_url | text | nullable |
| created_at | timestamptz | |

### vitamins jsonb örneği
```json
{
  "vitamin_a": 120,
  "vitamin_c": 45,
  "vitamin_d": 2.1,
  "vitamin_e": 3.4,
  "vitamin_k": 18,
  "vitamin_b1": 0.3,
  "vitamin_b2": 0.4,
  "vitamin_b3": 5.2,
  "vitamin_b6": 0.6,
  "vitamin_b9": 80,
  "vitamin_b12": 1.8,
  "calcium": 180,
  "iron": 2.4,
  "magnesium": 45,
  "zinc": 1.9,
  "potassium": 420
}
```

## 3. daily_summaries

| Kolon | Tip |
|------|-----|
| id | uuid |
| user_id | uuid |
| date | date |
| total_calories | numeric |
| total_protein | numeric |
| total_carbs | numeric |
| total_fat | numeric |
| total_vitamins | jsonb |
| goal_calories | integer |
| created_at | timestamptz |
| updated_at | timestamptz |

Unique: (user_id, date)

## 4. favorite_foods

| Kolon | Tip |
|------|-----|
| id | uuid |
| user_id | uuid |
| food_name | text |
| external_id | text |
| source | text |
| nutrients | jsonb |
| created_at | timestamptz |

## İlişkiler

- profiles 1 → N food_logs
- profiles 1 → N daily_summaries
- profiles 1 → N favorite_foods
