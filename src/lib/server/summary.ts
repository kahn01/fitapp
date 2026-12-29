import { type Account } from "./coach-auth";
import { type Access } from "../dot";
import { planKey, readPlan, stepKey, type Exercise } from "../sports";
import { shiftDate } from "../dates";

export async function summary({ sb, user }: Account, access: Access, today: string, zone: string) {
  const from = shiftDate(today, -6);
  const day = (stamp: string) => new Date(stamp).toLocaleDateString("en-CA", { timeZone: zone });
  const out: Record<string, unknown> = {};
  const tasks: Promise<void>[] = [];
  if (access.training)
    tasks.push(
      (async () => {
        const since = shiftDate(from, -1) + "T00:00:00Z";
        const [cardio, fitness, plans] = await Promise.all([
          sb
            .from("cardio_logs")
            .select("started_at,activity,duration_minutes,distance_km,average_heart_rate")
            .eq("user_id", user)
            .gte("started_at", since)
            .order("started_at", { ascending: false })
            .limit(24)
            .throwOnError(),
          sb
            .from("workout_sessions")
            .select("started_at,duration_minutes,exercises")
            .eq("user_id", user)
            .gte("started_at", since)
            .order("started_at", { ascending: false })
            .limit(10)
            .throwOnError(),
          sb
            .from("habit_logs")
            .select("logged_at,note")
            .match({ user_id: user, habit_key: planKey })
            .gte("logged_at", today)
            .lte("logged_at", shiftDate(today, 6))
            .throwOnError(),
        ]);
        out.cardio = cardio.data?.filter(
          (row) => day(row.started_at) >= from && day(row.started_at) <= today,
        );
        out.fitness = fitness.data
          ?.filter((row) => day(row.started_at) >= from && day(row.started_at) <= today)
          .map((row) => ({
            date: day(row.started_at),
            minutes: row.duration_minutes,
            exercises: (row.exercises as Exercise[]).slice(0, 8).map((ex) => ({
              name: ex.name.slice(0, 60),
              sets: ex.sets
                .filter((s) => s.completed ?? s.done)
                .slice(0, 8)
                .map((s) => [s.reps, s.weight_kg ?? s.weight ?? null]),
            })),
          }));
        out.planned = plans.data?.flatMap((row) => {
          const p = readPlan(row.note);
          return p ? [{ date: p.date, time: p.time, sport: p.sport, minutes: p.minutes }] : [];
        });
      })(),
    );
  if (access.steps)
    tasks.push(
      (async () => {
        out.steps = (
          await sb
            .from("habit_logs")
            .select("logged_at,value")
            .match({ user_id: user, habit_key: stepKey })
            .gte("logged_at", from)
            .lte("logged_at", today)
            .throwOnError()
        ).data;
      })(),
    );
  if (access.recovery)
    tasks.push(
      (async () => {
        const [checks, sleep] = await Promise.all([
          sb
            .from("daily_checkins")
            .select("logged_at,mood,energy,soreness,stress")
            .eq("user_id", user)
            .gte("logged_at", from)
            .lte("logged_at", today)
            .throwOnError(),
          sb
            .from("sleep_logs")
            .select("sleep_date,duration_minutes,quality")
            .eq("user_id", user)
            .gte("sleep_date", from)
            .lte("sleep_date", today)
            .throwOnError(),
        ]);
        out.checkins = checks.data;
        out.sleep = sleep.data;
      })(),
    );
  if (access.nutrition)
    tasks.push(
      (async () => {
        const [food, water, profile] = await Promise.all([
          sb
            .from("food_logs")
            .select("logged_at,calories,protein,carbs,fat")
            .eq("user_id", user)
            .gte("logged_at", from)
            .lte("logged_at", today)
            .throwOnError(),
          sb
            .from("water_logs")
            .select("logged_at,amount_ml")
            .eq("user_id", user)
            .gte("logged_at", from)
            .lte("logged_at", today)
            .throwOnError(),
          sb
            .from("profiles")
            .select("calorie_goal,protein_goal_g,carbs_goal_g,fat_goal_g")
            .eq("id", user)
            .maybeSingle()
            .throwOnError(),
        ]);
        const days: Record<string, Record<string, number>> = {};
        for (const row of [...(food.data ?? []), ...(water.data ?? [])]) {
          const totals = (days[row.logged_at] ??= {});
          for (const [key, value] of Object.entries(row))
            if (key !== "logged_at" && value != null) totals[key] = (totals[key] ?? 0) + Number(value);
        }
        out.goals = profile.data;
        out.nutrition = days;
      })(),
    );
  await Promise.all(tasks);
  return out;
}
