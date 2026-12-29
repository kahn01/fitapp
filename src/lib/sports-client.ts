"use client";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "./supabase/client";
import {
  type Session,
  type Step,
  type SportData,
  type Checkin,
  type Plan,
  stepKey,
  planKey,
  emptySports,
  readPlan,
  restoreDistance,
  sessionRow,
} from "./sports";
import { toLocalDate, shiftDate } from "./dates";
const demoKey = "fitapp:demo:sports:1";
function demo(): SportData {
  const stored = sessionStorage.getItem(demoKey);
  if (stored) return JSON.parse(stored);
  const today = toLocalDate(new Date());
  const sessions: Session[] = (["swimming", "running", "cycling", "fitness"] as const).map((activity, i) => ({
    id: "demo" + i,
    activity,
    started_at: new Date(shiftDate(today, -i - 1) + "T10:00:00").toISOString(),
    duration_minutes: [32, 28, 51, 44][i],
    distance_km: [1.2, 4.5, 18, null][i],
    average_heart_rate: [121, 135, 127, null][i],
    notes: null,
    ...(i === 3
      ? {
          title: "Tüm vücut",
          exercises: [
            {
              name: "Squat",
              muscle: "Bacak",
              sets: [
                { weight_kg: 30, reps: 10, completed: true },
                { weight_kg: 35, reps: 8, completed: true },
              ],
            },
          ],
        }
      : {}),
  }));
  const steps = [6240, 8501, 4124, 9650, 5350, 7430, 8150].map((value, i) => ({
    logged_at: shiftDate(today, -i),
    note: null,
    value,
  }));
  const result = { ...emptySports, sessions, steps };
  sessionStorage.setItem(demoKey, JSON.stringify(result));
  return result;
}
export async function loadSports(userId: string | null): Promise<SportData> {
  const sb = createClient();
  if (!sb) return demo();
  if (!userId) throw Error("Giriş yapmalısın.");
  const [cardio, workouts, habits, feelings] = await Promise.all([
    sb
      .from("cardio_logs")
      .select("id,started_at,duration_minutes,activity,notes,distance_km,average_heart_rate,estimated_kcal,estimated_gross_kcal,estimate_met,estimate_weight_kg,estimate_intensity")
      .eq("user_id", userId)
      .order("started_at", { ascending: false })
      .limit(750),
    sb
      .from("workout_sessions")
      .select("id,started_at,duration_minutes,title,exercises,notes,estimated_kcal,estimated_gross_kcal,estimate_met,estimate_weight_kg,estimate_intensity")
      .eq("user_id", userId)
      .order("started_at", { ascending: false })
      .limit(500),
    sb
      .from("habit_logs")
      .select("habit_key,logged_at,value,note")
      .eq("user_id", userId)
      .in("habit_key", [stepKey, planKey])
      .order("logged_at", { ascending: false })
      .limit(950),
    sb
      .from("daily_checkins")
      .select("logged_at,mood,soreness,stress,energy")
      .eq("user_id", userId)
      .order("logged_at", { ascending: false })
      .limit(14),
  ]);
  if (cardio.error || workouts.error || habits.error || feelings.error)
    throw Error("Spor kayıtları yüklenemedi. Bağlantını kontrol edip tekrar dene.");
  const sessions: Session[] = [
    ...cardio.data.map(restoreDistance),
    ...workouts.data.map((s) => ({ ...s, activity: "fitness", distance_km: null, average_heart_rate: null })),
  ];
  const steps = habits.data
    .filter((r) => r.habit_key === stepKey)
    .map((r) => ({ logged_at: r.logged_at, note: r.note, value: Number(r.value) }));
  const plans = habits.data.filter((r) => r.habit_key === planKey).flatMap((r) => readPlan(r.note) ?? []);
  return {
    sessions: sessions.sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at)),
    steps,
    plans,
    checkins: feelings.data,
  };
}
type Change =
  | { type: "session"; session: Session }
  | { type: "delete"; session: Session }
  | { type: "steps"; steps: Step[] }
  | { type: "check"; check: Checkin }
  | { type: "plans"; plans: Plan[] }
  | { type: "remove-plan"; date: string };
export async function changeSports(userId: string | null, change: Change) {
  const sb = createClient();
  if (!sb) {
    const saved = demo();
    if (change.type === "session")
      saved.sessions = [change.session, ...saved.sessions.filter((x) => x.id !== change.session.id)].sort(
        (a, b) => Date.parse(b.started_at) - Date.parse(a.started_at),
      );
    if (change.type === "delete") saved.sessions = saved.sessions.filter((x) => x.id !== change.session.id);
    if (change.type === "steps")
      saved.steps = [
        ...change.steps,
        ...saved.steps.filter((x) => !change.steps.some((s) => s.logged_at === x.logged_at)),
      ];
    if (change.type === "plans")
      saved.plans = [
        ...change.plans,
        ...saved.plans.filter((x) => !change.plans.some((s) => s.date === x.date)),
      ];
    if (change.type === "remove-plan") saved.plans = saved.plans.filter((x) => x.date !== change.date);
    if (change.type === "check")
      saved.checkins = [
        change.check,
        ...saved.checkins.filter((x) => x.logged_at !== change.check.logged_at),
      ];
    sessionStorage.setItem(demoKey, JSON.stringify(saved));
    return;
  }
  if (!userId) throw Error("Oturum bulunamadı.");
  if (change.type === "session" || change.type === "delete") {
    const table = change.session.activity === "fitness" ? "workout_sessions" : "cardio_logs";
    if (change.type === "session")
      await sb
        .from(table)
        .upsert({ ...sessionRow(change.session), user_id: userId })
        .throwOnError();
    else
      await sb
        .from(table)
        .delete()
        .eq("id", change.session.id)
        .eq("user_id", userId)
        .select("id")
        .single()
        .throwOnError();
  } else if (change.type === "check") {
    await sb
      .from("daily_checkins")
      .upsert({ ...change.check, user_id: userId }, { onConflict: "user_id,logged_at" })
      .throwOnError();
  } else if (change.type === "remove-plan") {
    await sb
      .from("habit_logs")
      .delete()
      .match({ user_id: userId, habit_key: planKey, logged_at: change.date })
      .throwOnError();
  } else {
    const rows =
      change.type === "steps"
        ? change.steps.map((step) => ({
            ...step,
            user_id: userId,
            habit_key: stepKey,
            completed: step.value >= 10000,
          }))
        : change.plans.map((p) => ({
            user_id: userId,
            logged_at: p.date,
            habit_key: planKey,
            note: JSON.stringify(p),
            completed: false,
          }));
    if (rows.length)
      await sb.from("habit_logs").upsert(rows, { onConflict: "user_id,habit_key,logged_at" }).throwOnError();
  }
}
export function useSports() {
  const [account, setAccount] = useState<string | null | undefined>(undefined);
  const [data, setData] = useState<SportData>(emptySports);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((v) => v + 1), []);
  useEffect(() => {
    let active = true;
    async function fetchData() {
      setError("");
      const sb = createClient();
      const id = sb ? (await sb.auth.getUser()).data.user?.id : null;
      if (id === undefined) throw Error("Yeniden giriş yap.");
      const result = await loadSports(id);
      if (active) {
        setAccount(id);
        setData(result);
      }
    }
    fetchData().catch(() => {
      if (active) setError("Kayıtların alınamadı. Yenilemeyi dene.");
    });
    return () => {
      active = false;
    };
  }, [revision]);
  async function save(change: Change) {
    if (busy || account === undefined) return false;
    setBusy(true);
    setError("");
    try {
      await changeSports(account, change);
      reload();
      return true;
    } catch {
      setError("Kaydedilemedi. Bilgilerini ve bağlantını kontrol et.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { data, account, save, busy, error, reload };
}

async function importId(user: string, s: Session) {
  const identity = [user, s.started_at, s.activity, s.duration_minutes].join("/");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity));
  const hex = Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, "0")).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    "8" + hex.slice(13, 16),
    "a" + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join("-");
}

export async function importSports(
  user: string | null,
  sessions: Session[],
  steps: Step[],
  replace: Set<string>,
) {
  const sb = createClient();
  const rows = await Promise.all(
    sessions.map(async (s) => ({ ...s, id: await importId(user ?? "demo", s) })),
  );
  if (!sb) {
    const saved = demo();
    saved.sessions = [
      ...rows.filter((s) => !saved.sessions.some((x) => x.id === s.id)),
      ...saved.sessions,
    ].sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
    saved.steps = [...steps, ...saved.steps.filter((s) => !steps.some((x) => x.logged_at === s.logged_at))];
    sessionStorage.setItem(demoKey, JSON.stringify(saved));
    return rows.length + steps.length;
  }
  if (!user) throw Error();
  let count = 0;
  for (const fitness of [true, false]) {
    const records = rows
      .filter((s) => (s.activity === "fitness") === fitness)
      .map((s) => ({ ...sessionRow(s), user_id: user }));
    for (let i = 0; i < records.length; i += 100) {
      const { data } = await sb
        .from(fitness ? "workout_sessions" : "cardio_logs")
        .upsert(records.slice(i, i + 100), { onConflict: "id", ignoreDuplicates: true })
        .select("id")
        .throwOnError();
      count += data?.length ?? 0;
    }
  }
  for (const overwrite of [false, true]) {
    const records = steps
      .filter((s) => replace.has(s.logged_at) === overwrite)
      .map((s) => ({ ...s, user_id: user, habit_key: stepKey, completed: s.value >= 10000 }));
    for (let i = 0; i < records.length; i += 100) {
      const { data } = await sb
        .from("habit_logs")
        .upsert(records.slice(i, i + 100), {
          onConflict: "user_id,habit_key,logged_at",
          ignoreDuplicates: !overwrite,
        })
        .select("logged_at")
        .throwOnError();
      count += data?.length ?? 0;
    }
  }
  return count;
}

export async function dailyMotion(user: string | null, date: string) {
  const sb = createClient();
  if (!sb) {
    const d = demo();
    return {
      workouts: d.sessions.filter((s) => toLocalDate(new Date(s.started_at)) === date),
      steps: d.steps.find((s) => s.logged_at === date)?.value,
      plan: d.plans.find((s) => s.date === date),
    };
  }
  if (!user) throw Error("Giriş yap.");
  const start = new Date(date + "T00:00").toISOString(),
    end = new Date(shiftDate(date, 1) + "T00:00").toISOString();
  const [cardio, fitness, habits] = await Promise.all([
    sb
      .from("cardio_logs")
      .select("duration_minutes")
      .eq("user_id", user)
      .gte("started_at", start)
      .lt("started_at", end)
      .throwOnError(),
    sb
      .from("workout_sessions")
      .select("duration_minutes")
      .eq("user_id", user)
      .gte("started_at", start)
      .lt("started_at", end)
      .throwOnError(),
    sb
      .from("habit_logs")
      .select("habit_key,note,value")
      .match({ user_id: user, logged_at: date })
      .in("habit_key", [planKey, stepKey])
      .throwOnError(),
  ]);
  const steps = habits.data?.find((r) => r.habit_key === stepKey)?.value;
  return {
    workouts: [...(cardio.data ?? []), ...(fitness.data ?? [])],
    steps: steps == null ? undefined : Number(steps),
    plan: readPlan(habits.data?.find((r) => r.habit_key === planKey)?.note),
  };
}
