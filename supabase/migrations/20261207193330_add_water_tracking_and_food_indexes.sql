-- Persistent water intake and query indexes for FitApp.
create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at date not null default current_date,
  amount_ml integer not null check (amount_ml > 0 and amount_ml <= 3000),
  created_at timestamptz not null default now()
);
create index if not exists water_logs_user_date_idx on public.water_logs(user_id, logged_at desc);
create index if not exists food_logs_user_date_idx on public.food_logs(user_id, logged_at desc);
alter table public.water_logs enable row level security;
grant select, insert, delete on public.water_logs to authenticated;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='water_logs' and policyname='water_logs_select_own') then
    create policy water_logs_select_own on public.water_logs for select to authenticated using ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='water_logs' and policyname='water_logs_insert_own') then
    create policy water_logs_insert_own on public.water_logs for insert to authenticated with check ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='water_logs' and policyname='water_logs_delete_own') then
    create policy water_logs_delete_own on public.water_logs for delete to authenticated using ((select auth.uid()) = user_id);
  end if;
end $$;
