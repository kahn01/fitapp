-- Optional estimate metadata. Existing rows retain NULL, not zero or invented estimates.
alter table public.food_logs add column if not exists estimate_metadata jsonb;
alter table public.favorite_foods add column if not exists estimate_metadata jsonb;
alter table public.workout_sessions
 add column if not exists estimated_kcal integer check(estimated_kcal>=0),
 add column if not exists estimated_gross_kcal integer check(estimated_gross_kcal>=0),
 add column if not exists estimate_met numeric check(estimate_met>=1),
 add column if not exists estimate_weight_kg numeric check(estimate_weight_kg between 20 and 350),
 add column if not exists estimate_intensity text check(estimate_intensity in ('light','moderate','vigorous'));
alter table public.cardio_logs
 add column if not exists estimated_kcal integer check(estimated_kcal>=0),
 add column if not exists estimated_gross_kcal integer check(estimated_gross_kcal>=0),
 add column if not exists estimate_met numeric check(estimate_met>=1),
 add column if not exists estimate_weight_kg numeric check(estimate_weight_kg between 20 and 350),
 add column if not exists estimate_intensity text check(estimate_intensity in ('light','moderate','vigorous'));
