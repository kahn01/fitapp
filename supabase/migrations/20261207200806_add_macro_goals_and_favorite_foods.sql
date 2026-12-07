alter table public.profiles
  add column if not exists protein_goal_g integer,
  add column if not exists carbs_goal_g integer,
  add column if not exists fat_goal_g integer;

create table if not exists public.favorite_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  food_name text not null,
  serving_size numeric not null default 100,
  serving_unit text not null default 'g',
  calories numeric not null default 0,
  protein numeric not null default 0,
  carbs numeric not null default 0,
  fat numeric not null default 0,
  fiber numeric,
  sugar numeric,
  source text,
  external_id text,
  brand text,
  image_url text,
  vitamins jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint favorite_foods_user_food_unique unique(user_id, food_name, serving_size, serving_unit)
);

alter table public.favorite_foods enable row level security;
drop policy if exists "Users manage own favorite foods" on public.favorite_foods;
create policy "Users manage own favorite foods" on public.favorite_foods
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.favorite_foods to authenticated;