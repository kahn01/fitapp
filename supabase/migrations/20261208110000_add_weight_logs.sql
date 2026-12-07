create table if not exists public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at date not null default current_date,
  weight_kg numeric(5,2) not null check (weight_kg >= 25 and weight_kg <= 350),
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, logged_at)
);
create index if not exists weight_logs_user_date_idx on public.weight_logs (user_id, logged_at desc);
alter table public.weight_logs enable row level security;
create policy "Users can view their own weight logs" on public.weight_logs for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert their own weight logs" on public.weight_logs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their own weight logs" on public.weight_logs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their own weight logs" on public.weight_logs for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.weight_logs to authenticated;
