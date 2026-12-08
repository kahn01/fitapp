-- FİTAPP expanded fitness tracking schema
create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 600),
  notes text,
  exercises jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists workout_sessions_user_started_idx on public.workout_sessions(user_id, started_at desc);

create table if not exists public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_at date not null default current_date,
  waist_cm numeric(5,1), chest_cm numeric(5,1), arm_cm numeric(5,1),
  thigh_cm numeric(5,1), hip_cm numeric(5,1), neck_cm numeric(5,1),
  body_fat_pct numeric(4,1), muscle_mass_kg numeric(5,1),
  note text, created_at timestamptz not null default now(),
  unique(user_id, measured_at),
  check (waist_cm is null or waist_cm between 20 and 250),
  check (chest_cm is null or chest_cm between 20 and 250),
  check (arm_cm is null or arm_cm between 5 and 100),
  check (thigh_cm is null or thigh_cm between 10 and 150),
  check (hip_cm is null or hip_cm between 20 and 250),
  check (neck_cm is null or neck_cm between 10 and 100),
  check (body_fat_pct is null or body_fat_pct between 1 and 75),
  check (muscle_mass_kg is null or muscle_mass_kg between 1 and 250)
);
create index if not exists body_measurements_user_date_idx on public.body_measurements(user_id, measured_at desc);

create table if not exists public.cardio_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  activity text not null check (activity in ('walking','running','cycling','swimming','rowing','elliptical','other')),
  started_at timestamptz not null default now(),
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  distance_km numeric(7,2) check (distance_km is null or distance_km between 0 and 1000),
  average_heart_rate integer check (average_heart_rate is null or average_heart_rate between 30 and 240),
  notes text, created_at timestamptz not null default now()
);
create index if not exists cardio_logs_user_started_idx on public.cardio_logs(user_id, started_at desc);

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_key text not null,
  logged_at date not null default current_date,
  completed boolean not null default true,
  value numeric(10,2),
  note text,
  created_at timestamptz not null default now(),
  unique(user_id, habit_key, logged_at)
);
create index if not exists habit_logs_user_date_idx on public.habit_logs(user_id, logged_at desc);

create table if not exists public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  sleep_date date not null default current_date,
  bedtime timestamptz,
  wake_time timestamptz,
  duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 1440),
  quality smallint check (quality is null or quality between 1 and 5),
  note text, created_at timestamptz not null default now(),
  unique(user_id, sleep_date)
);
create index if not exists sleep_logs_user_date_idx on public.sleep_logs(user_id, sleep_date desc);

create table if not exists public.daily_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at date not null default current_date,
  energy smallint check (energy is null or energy between 1 and 5),
  mood smallint check (mood is null or mood between 1 and 5),
  soreness smallint check (soreness is null or soreness between 1 and 5),
  stress smallint check (stress is null or stress between 1 and 5),
  notes text, created_at timestamptz not null default now(),
  unique(user_id, logged_at)
);
create index if not exists daily_checkins_user_date_idx on public.daily_checkins(user_id, logged_at desc);

do $$
declare t text;
begin
  foreach t in array array['workout_sessions','body_measurements','cardio_logs','habit_logs','sleep_logs','daily_checkins'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_select_own', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t || '_select_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t || '_insert_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_update_own', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_update_own', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t || '_delete_own', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

create table if not exists public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at date not null default current_date,
  storage_path text not null unique,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists progress_photos_user_date_idx on public.progress_photos(user_id, logged_at desc);
alter table public.progress_photos enable row level security;
drop policy if exists progress_photos_select_own on public.progress_photos;
create policy "progress_photos_select_own" on public.progress_photos for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists progress_photos_insert_own on public.progress_photos;
create policy "progress_photos_insert_own" on public.progress_photos for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists progress_photos_update_own on public.progress_photos;
create policy "progress_photos_update_own" on public.progress_photos for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists progress_photos_delete_own on public.progress_photos;
create policy "progress_photos_delete_own" on public.progress_photos for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.progress_photos to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 10485760, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
drop policy if exists progress_photo_objects_select_own on storage.objects;
create policy "progress_photo_objects_select_own" on storage.objects for select to authenticated using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists progress_photo_objects_insert_own on storage.objects;
create policy "progress_photo_objects_insert_own" on storage.objects for insert to authenticated with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists progress_photo_objects_update_own on storage.objects;
create policy "progress_photo_objects_update_own" on storage.objects for update to authenticated using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text) with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists progress_photo_objects_delete_own on storage.objects;
create policy "progress_photo_objects_delete_own" on storage.objects for delete to authenticated using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Explicitly deny unauthenticated Data API access to personal fitness records.
revoke all privileges on table public.workout_sessions, public.body_measurements, public.cardio_logs, public.habit_logs, public.sleep_logs, public.daily_checkins, public.progress_photos from anon;
grant select, insert, update, delete on table public.workout_sessions, public.body_measurements, public.cardio_logs, public.habit_logs, public.sleep_logs, public.daily_checkins, public.progress_photos to authenticated;
