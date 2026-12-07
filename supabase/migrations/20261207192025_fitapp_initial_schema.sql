-- Canonical bootstrap schema for a clean FitApp installation.
-- This file restores the original initial migration that was missing from the repository.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  gender text check (gender in ('male','female')),
  birth_date date,
  height_cm numeric check (height_cm is null or height_cm between 100 and 250),
  weight_kg numeric check (weight_kg is null or weight_kg between 25 and 350),
  activity_level text check (activity_level is null or activity_level in ('sedentary','light','moderate','active','very_active')),
  bmr integer,
  tdee integer,
  calorie_goal integer,
  goal_type text check (goal_type is null or goal_type in ('cut','maintain','bulk')),
  goal_percentage numeric,
  protein_goal_g integer,
  carbs_goal_g integer,
  fat_goal_g integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at date not null default current_date,
  meal_type text not null check (meal_type in ('breakfast','lunch','dinner','snack')),
  food_name text not null,
  brand text,
  barcode text,
  source text not null default 'custom' check (source in ('openfoodfacts','usda','custom')),
  external_id text,
  serving_size numeric not null default 100,
  serving_unit text not null default 'g' check (serving_unit in ('g','ml','piece')),
  calories numeric not null default 0,
  protein numeric not null default 0,
  carbs numeric not null default 0,
  fat numeric not null default 0,
  fiber numeric,
  sugar numeric,
  vitamins jsonb not null default '{}'::jsonb,
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.daily_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null default current_date,
  total_calories numeric not null default 0,
  total_protein numeric not null default 0,
  total_carbs numeric not null default 0,
  total_fat numeric not null default 0,
  total_vitamins jsonb not null default '{}'::jsonb,
  goal_calories integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists food_logs_user_date_idx on public.food_logs(user_id,logged_at desc);
create index if not exists daily_summaries_user_date_idx on public.daily_summaries(user_id,date desc);

alter table public.profiles enable row level security;
alter table public.food_logs enable row level security;
alter table public.daily_summaries enable row level security;
grant select,insert,update,delete on public.profiles to authenticated;
grant select,insert,update,delete on public.food_logs to authenticated;
grant select,insert,update,delete on public.daily_summaries to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_select_own') then
    create policy profiles_select_own on public.profiles for select to authenticated using ((select auth.uid())=id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_insert_own') then
    create policy profiles_insert_own on public.profiles for insert to authenticated with check ((select auth.uid())=id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='profiles' and policyname='profiles_update_own') then
    create policy profiles_update_own on public.profiles for update to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='food_logs' and policyname='food_logs_select_own') then
    create policy food_logs_select_own on public.food_logs for select to authenticated using ((select auth.uid())=user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='food_logs' and policyname='food_logs_insert_own') then
    create policy food_logs_insert_own on public.food_logs for insert to authenticated with check ((select auth.uid())=user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='food_logs' and policyname='food_logs_update_own') then
    create policy food_logs_update_own on public.food_logs for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='food_logs' and policyname='food_logs_delete_own') then
    create policy food_logs_delete_own on public.food_logs for delete to authenticated using ((select auth.uid())=user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='daily_summaries' and policyname='daily_summaries_select_own') then
    create policy daily_summaries_select_own on public.daily_summaries for select to authenticated using ((select auth.uid())=user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='daily_summaries' and policyname='daily_summaries_insert_own') then
    create policy daily_summaries_insert_own on public.daily_summaries for insert to authenticated with check ((select auth.uid())=user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='daily_summaries' and policyname='daily_summaries_update_own') then
    create policy daily_summaries_update_own on public.daily_summaries for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='daily_summaries' and policyname='daily_summaries_delete_own') then
    create policy daily_summaries_delete_own on public.daily_summaries for delete to authenticated using ((select auth.uid())=user_id);
  end if;
end $$;
