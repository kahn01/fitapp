alter table public.favorite_foods
  add column if not exists serving_size numeric not null default 100,
  add column if not exists serving_unit text not null default 'g',
  add column if not exists calories numeric not null default 0,
  add column if not exists protein numeric not null default 0,
  add column if not exists carbs numeric not null default 0,
  add column if not exists fat numeric not null default 0,
  add column if not exists fiber numeric,
  add column if not exists sugar numeric,
  add column if not exists brand text,
  add column if not exists image_url text,
  add column if not exists vitamins jsonb not null default '{}'::jsonb;

create unique index if not exists favorite_foods_user_food_serving_unique
  on public.favorite_foods(user_id, food_name, serving_size, serving_unit);

alter table public.favorite_foods enable row level security;
grant select, insert, update, delete on public.favorite_foods to authenticated;