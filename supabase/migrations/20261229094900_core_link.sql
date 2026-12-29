-- Standalone ELLEM Core bridge. Tokens are distinct from FitApp login and the old YKS relay.
-- Private schema is not exposed by PostgREST. Public wrappers are SECURITY INVOKER;
-- the bounded internal definer validates the token, pins user_id, and does not accept arbitrary SQL.
create schema if not exists fitapp_core_private;
revoke all on schema fitapp_core_private from public;
grant usage on schema fitapp_core_private to anon, authenticated;
create table if not exists fitapp_core_private.tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text unique not null check(length(token_hash)=64),
  label text not null default 'ELLEM Core',
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create table if not exists fitapp_core_private.daily_calls (
  token_id uuid not null references fitapp_core_private.tokens(id) on delete cascade,
  day date not null,
  calls integer not null default 1,
  primary key(token_id,day)
);
create table if not exists fitapp_core_private.writes (
  token_id uuid not null references fitapp_core_private.tokens(id) on delete cascade,
  idem text not null,
  action text not null,
  request_hash text not null,
  receipt jsonb not null,
  created_at timestamptz not null default now(),
  primary key(token_id,idem)
);
alter table fitapp_core_private.tokens enable row level security;
alter table fitapp_core_private.daily_calls enable row level security;
alter table fitapp_core_private.writes enable row level security;
revoke all on all tables in schema fitapp_core_private from public, anon, authenticated;

create or replace function fitapp_core_private.invoke(raw_token text, action text, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  tok fitapp_core_private.tokens%rowtype;
  today_tr date := (now() at time zone 'Europe/Istanbul')::date;
  day_from date; day_to date; logged date; stamp timestamptz;
  row_id uuid; existing fitapp_core_private.writes%rowtype; idem_key text; req_hash text;
  f jsonb; receipt jsonb; dur integer; activity text; day_calls integer;
  grams numeric; kcal numeric; protein numeric; carbs numeric; fat numeric;
  active_kcal integer; gross_kcal integer; met numeric; weight numeric;
  intensity text; distance numeric;
begin
  if raw_token is null or raw_token !~ '^[a-f0-9]{64}$' then
    raise exception 'Unauthorized' using errcode='28000';
  end if;
  select * into tok from fitapp_core_private.tokens
    where token_hash=encode(sha256(convert_to(raw_token,'UTF8')),'hex') and revoked_at is null;
  if not found then raise exception 'Unauthorized' using errcode='28000'; end if;
  if payload is null or jsonb_typeof(payload) <> 'object' or length(payload::text)>24000 then
    raise exception 'Invalid request' using errcode='22023';
  end if;
  if action='status' then return jsonb_build_object('connected',true,'scopes',jsonb_build_array('nutrition:read','nutrition:write','training:read','training:write')); end if;
  insert into fitapp_core_private.daily_calls(token_id,day) values(tok.id,today_tr)
    on conflict(token_id,day) do update set calls=fitapp_core_private.daily_calls.calls+1
      where fitapp_core_private.daily_calls.calls<120 returning calls into day_calls;
  if day_calls is null then raise exception 'Daily request limit' using errcode='P0001'; end if;

  if action='profile' then
    return coalesce((select jsonb_build_object('weightKg',p.weight_kg,'calorieGoal',p.calorie_goal,'proteinGoal',p.protein_goal_g,'carbsGoal',p.carbs_goal_g,'fatGoal',p.fat_goal_g)
      from public.profiles p where p.id=tok.user_id),'{}'::jsonb);
  end if;
  if action='summary' then
    day_from:=(payload->>'from')::date; day_to:=(payload->>'to')::date;
    if day_from is null or day_to is null or day_from>day_to or day_to-day_from>13 or day_to>today_tr or day_from<today_tr-365 then
      raise exception 'Select a valid range of at most 14 days' using errcode='22023';
    end if;
    return jsonb_build_object(
      'from',day_from,'to',day_to,
      'foods',coalesce((select jsonb_agg(to_jsonb(x)) from (select fl.id,fl.logged_at,fl.meal_type,fl.food_name,fl.serving_size,fl.serving_unit,fl.calories,fl.protein,fl.carbs,fl.fat,fl.source,fl.estimate_metadata from public.food_logs fl where fl.user_id=tok.user_id and fl.logged_at between day_from and day_to order by fl.logged_at desc,fl.created_at desc limit 160) x),'[]'::jsonb),
      'cardio',coalesce((select jsonb_agg(to_jsonb(x)) from (select cl.id,cl.activity,cl.started_at,cl.duration_minutes,cl.distance_km,cl.estimated_kcal,cl.estimated_gross_kcal,cl.estimate_met,cl.estimate_intensity from public.cardio_logs cl where cl.user_id=tok.user_id and (cl.started_at at time zone 'Europe/Istanbul')::date between day_from and day_to order by cl.started_at desc limit 80) x),'[]'::jsonb),
      'fitness',coalesce((select jsonb_agg(to_jsonb(x)) from (select ws.id,ws.title,ws.started_at,ws.duration_minutes,ws.exercises,ws.estimated_kcal,ws.estimated_gross_kcal,ws.estimate_met,ws.estimate_intensity from public.workout_sessions ws where ws.user_id=tok.user_id and (ws.started_at at time zone 'Europe/Istanbul')::date between day_from and day_to order by ws.started_at desc limit 50) x),'[]'::jsonb),
      'water',coalesce((select jsonb_agg(to_jsonb(x)) from (select logged_at,sum(amount_ml) as amount_ml from public.water_logs where user_id=tok.user_id and logged_at between day_from and day_to group by logged_at order by logged_at desc) x),'[]'::jsonb));
  end if;
  if action not in ('food_log','workout_log') then raise exception 'Unknown action' using errcode='22023'; end if;
  idem_key:=payload->>'idempotencyKey'; if idem_key is null or idem_key !~ '^[a-zA-Z0-9:_-]{8,120}$' then raise exception 'Idempotency key required' using errcode='22023'; end if;
  req_hash:=encode(sha256(convert_to((payload-'idempotencyKey')::text,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended(tok.id::text||':'||idem_key,0));
  select * into existing from fitapp_core_private.writes where token_id=tok.id and fitapp_core_private.writes.idem=idem_key;
  if found then
    if existing.action<>action or existing.request_hash<>req_hash then raise exception 'Idempotency key already used with different data' using errcode='22023'; end if;
    return existing.receipt || jsonb_build_object('replayed',true);
  end if;

  if action='food_log' then
    f:=payload->'food'; logged:=(payload->>'date')::date;
    grams:=(f->>'serving_size')::numeric; kcal:=(f->>'calories')::numeric;
    protein:=(f->>'protein')::numeric; carbs:=(f->>'carbs')::numeric; fat:=(f->>'fat')::numeric;
    if logged is null or logged>today_tr or logged<today_tr-90 or coalesce(length(trim(f->>'food_name')),0) not between 1 and 120
       or coalesce(f->>'meal_type','') not in ('breakfast','lunch','dinner','snack')
       or coalesce(f->>'source','') not in ('usda','openfoodfacts') or coalesce(f->>'serving_unit','')<>'g'
       or coalesce(length(f->>'external_id'),0) not between 1 and 100
       or grams is null or grams<=0 or grams>5000 or kcal is null or kcal<0 or kcal>grams*10
       or protein is null or carbs is null or fat is null or protein<0 or carbs<0 or fat<0 or protein+carbs+fat>grams*1.06
       or coalesce(f->'estimate_metadata'->>'basis','')<>'database_per_100g' or jsonb_typeof(f->'estimate_metadata') is distinct from 'object'
       or (f->'estimate_metadata'->>'grams')::numeric is distinct from grams
       or (f->'estimate_metadata'->>'source') is distinct from f->>'source'
       or (f->'estimate_metadata'->>'code') is distinct from f->>'external_id' then
      raise exception 'Invalid source-backed food estimate' using errcode='22023';
    end if;
    insert into public.food_logs(user_id,logged_at,meal_type,food_name,serving_size,serving_unit,calories,protein,carbs,fat,source,external_id,brand,barcode,fiber,sugar,vitamins,estimate_metadata)
      values(tok.user_id,logged,f->>'meal_type',trim(f->>'food_name'),grams,'g',kcal,protein,carbs,fat,f->>'source',f->>'external_id',left(f->>'brand',120),left(f->>'barcode',32),(f->>'fiber')::numeric,(f->>'sugar')::numeric,coalesce(f->'vitamins','{}'::jsonb),f->'estimate_metadata') returning id into row_id;
    receipt:=jsonb_build_object('id',row_id,'type','food','date',logged,'food',f->>'food_name','grams',grams,'calories',kcal,'protein',protein,'carbs',carbs,'fat',fat,'estimated',true);
  else
    activity:=payload->>'activity'; dur:=(payload->>'durationMinutes')::integer; stamp:=(payload->>'startedAt')::timestamptz;
    distance:=(payload->>'distanceKm')::numeric;
    f:=payload->'estimate'; active_kcal:=(f->>'estimated_kcal')::integer; gross_kcal:=(f->>'estimated_gross_kcal')::integer; met:=(f->>'estimate_met')::numeric; weight:=(f->>'estimate_weight_kg')::numeric; intensity:=f->>'estimate_intensity';
    if activity is null or activity not in ('fitness','walking','running','cycling','swimming','rowing','elliptical')
       or dur is null or dur<1 or dur>(case when activity='fitness' then 600 else 1440 end)
       or stamp is null or stamp>now()+interval '2 minutes' or stamp<now()-interval '90 days'
       or (distance is not null and (distance<0 or distance>1000))
       or met is null or met<1 or met>20 or weight is null or weight<20 or weight>350
       or active_kcal is null or gross_kcal is null or active_kcal<0 or gross_kcal<active_kcal
       or abs(active_kcal-round((met-1)*3.5*weight/200*dur))>1
       or abs(gross_kcal-round(met*3.5*weight/200*dur))>1
       or (intensity is not null and intensity not in ('light','moderate','vigorous')) then
      raise exception 'Invalid workout estimate' using errcode='22023';
    end if;
    if activity='fitness' then
      insert into public.workout_sessions(user_id,title,started_at,completed_at,duration_minutes,notes,exercises,estimated_kcal,estimated_gross_kcal,estimate_met,estimate_weight_kg,estimate_intensity)
        values(tok.user_id,coalesce(nullif(left(trim(payload->>'title'),90),''),'Fitness'),stamp,stamp+dur*interval '1 minute',dur,'ELLEM Core · kullanıcı bildirimi','[]'::jsonb,active_kcal,gross_kcal,met,weight,intensity) returning id into row_id;
    else
      insert into public.cardio_logs(user_id,activity,started_at,duration_minutes,distance_km,notes,estimated_kcal,estimated_gross_kcal,estimate_met,estimate_weight_kg,estimate_intensity)
        values(tok.user_id,activity,stamp,dur,distance,'ELLEM Core · kullanıcı bildirimi',active_kcal,gross_kcal,met,weight,intensity) returning id into row_id;
    end if;
    receipt:=jsonb_build_object('id',row_id,'type','workout','activity',activity,'startedAt',stamp,'durationMinutes',dur,'estimated_kcal',active_kcal,'estimated_gross_kcal',gross_kcal,'estimated',true);
  end if;
  insert into fitapp_core_private.writes(token_id,idem,action,request_hash,receipt) values(tok.id,idem_key,action,req_hash,receipt);
  return receipt;
end $$;
revoke all on function fitapp_core_private.invoke(text,text,jsonb) from public;
grant execute on function fitapp_core_private.invoke(text,text,jsonb) to anon,authenticated;
create or replace function public.fitapp_core_rpc(raw_token text, action text, payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$ select fitapp_core_private.invoke(raw_token,action,payload) $$;
revoke all on function public.fitapp_core_rpc(text,text,jsonb) from public;
grant execute on function public.fitapp_core_rpc(text,text,jsonb) to anon,authenticated;

create or replace function fitapp_core_private.owner_action(action text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); count_active integer;
begin
  if uid is null then raise exception 'Unauthorized' using errcode='28000'; end if;
  if action='revoke' then update fitapp_core_private.tokens set revoked_at=now() where user_id=uid and revoked_at is null;
  elsif action<>'status' then raise exception 'Invalid action' using errcode='22023'; end if;
  select count(*) into count_active from fitapp_core_private.tokens where user_id=uid and revoked_at is null;
  return jsonb_build_object('linked',count_active>0,'activeConnections',count_active);
end $$;
revoke all on function fitapp_core_private.owner_action(text) from public;
grant execute on function fitapp_core_private.owner_action(text) to authenticated;
create or replace function public.fitapp_core_owner(action text)
returns jsonb language sql security invoker set search_path='' as $$ select fitapp_core_private.owner_action(action) $$;
revoke all on function public.fitapp_core_owner(text) from public,anon;
grant execute on function public.fitapp_core_owner(text) to authenticated;
