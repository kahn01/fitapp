import type { Intensity } from "./estimates";
import { z } from "zod";
import { shiftDate, toLocalDate } from "./dates";

export const sports = {
  swimming: "Yüzme",
  running: "Koşu",
  cycling: "Bisiklet",
  fitness: "Fitness",
  walking: "Yürüyüş",
  rowing: "Kürek",
  elliptical: "Eliptik",
  other: "Diğer",
} as const;
export type Sport = keyof typeof sports;
export const primarySports = ["swimming", "running", "cycling", "fitness"] as const;
export const planSchema = z
  .object({
    date: z.string().date(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    sport: z.enum([...primarySports, "walking", "rest"]),
    minutes: z.number().int().min(0).max(240),
    detail: z.string().trim().min(1).max(400),
  })
  .refine((s) => (s.sport === "rest" ? s.minutes === 0 : s.minutes >= 5));
export type Plan = z.infer<typeof planSchema>;
export type Slot = { date: string; time: string; minutes: number };
export const stepKey = "daily_steps",
  planKey = "dot_plan";
export function readPlan(value: string | null): Plan | null {
  try {
    const result = planSchema.safeParse(JSON.parse(value || ""));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
export function validPlan(plan: Plan[], today: string) {
  return (
    plan.length <= 7 &&
    new Set(plan.map((row) => row.date)).size === plan.length &&
    plan.every(
      (row) => row.date >= today && row.date <= shiftDate(today, 6) && minute(row.time) + row.minutes <= 1440,
    )
  );
}
function minute(time: string) {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}
export function conflicts(row: Plan, study: Slot[]) {
  return (
    row.sport !== "rest" &&
    study.some(
      (slot) =>
        slot.date === row.date &&
        minute(row.time) < minute(slot.time) + slot.minutes &&
        minute(row.time) + row.minutes > minute(slot.time),
    )
  );
}

export type SetRow = {
  reps: number;
  weight_kg?: number | null;
  completed?: boolean;
  weight?: number;
  done?: boolean;
};
export type Exercise = { name: string; muscle: string; sets: SetRow[] };
export type Session = {
  id: string;
  started_at: string;
  duration_minutes: number;
  notes: string | null;
  activity: Sport;
  distance_km: number | null;
  average_heart_rate: number | null;
  title?: string;
  exercises?: Exercise[];
  estimated_kcal?:number|null;
  estimated_gross_kcal?:number|null;
  estimate_met?:number|null;
  estimate_weight_kg?:number|null;
  estimate_intensity?:Intensity|null;
};
export type Checkin = { logged_at: string; energy: number; mood: number; soreness: number; stress: number };
export type Step = { logged_at: string; value: number; note: string | null };
export type SportData = { sessions: Session[]; steps: Step[]; plans: Plan[]; checkins: Checkin[] };
export const emptySports: SportData = { sessions: [], steps: [], plans: [], checkins: [] };
export const sessionDate = (s: Session) => toLocalDate(new Date(s.started_at));
export function displayMetric(activity: Sport, minutes: number, km: number | null) {
  if (!km || !minutes || !Number.isFinite(km) || !Number.isFinite(minutes) || km <= 0 || minutes <= 0)
    return "";
  if (activity === "cycling")
    return ((km * 60) / minutes).toLocaleString("tr-TR", { maximumFractionDigits: 1 }) + " km/sa";
  const pace = Math.round((60 * minutes) / km / (activity === "swimming" ? 10 : 1));
  return (
    Math.floor(pace / 60) +
    ":" +
    String(pace % 60).padStart(2, "0") +
    (activity === "swimming" ? " /100 m" : " /km")
  );
}
export function sessionInfo(s: Session) {
  if (s.activity !== "fitness")
    return [
      s.distance_km
        ? s.activity === "swimming"
          ? Math.round(s.distance_km * 1000) + " m"
          : s.distance_km.toLocaleString("tr-TR") + " km"
        : null,
      displayMetric(s.activity, s.duration_minutes, s.distance_km),
      s.average_heart_rate ? s.average_heart_rate + " bpm" : null,
    ]
      .filter(Boolean)
      .join(" · ");
  const sets = (s.exercises ?? []).flatMap((e) => e.sets).filter((row) => row.completed ?? row.done);
  if (!sets.length) return "";
  const kg = sets.reduce(
    (total, row) => total + Number(row.reps) * Number(row.weight_kg ?? row.weight ?? 0),
    0,
  );
  return [
    sets.length + " set",
    kg ? kg.toLocaleString("tr-TR", { maximumFractionDigits: 1 }) + " kg hacim" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function sessionRow(session: Session) {
  const {
    id,
    started_at,
    duration_minutes,
    notes,
    activity,
    average_heart_rate,
    distance_km,
    exercises,
    title,
  } = session;
  const estimate = "estimated_kcal" in session? {estimated_kcal:session.estimated_kcal??null,estimated_gross_kcal:session.estimated_gross_kcal??null,estimate_met:session.estimate_met??null,estimate_weight_kg:session.estimate_weight_kg??null,estimate_intensity:session.estimate_intensity??null }:{};
  const info={id,started_at,duration_minutes,notes,...estimate};
  return activity === "fitness"
    ? {
        ...info,
        title: title || "Fitness",
        exercises: exercises ?? [],
        completed_at: new Date(Date.parse(started_at) + duration_minutes * 60000).toISOString(),
      }
    : { ...info, activity, average_heart_rate, distance_km, notes: cardioDetails(distance_km, notes) };
}
export const hm = (d: Date) =>
  String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
export function duplicate(a: Session, b: Session) {
  return (
    a.id === b.id ||
    (a.activity === b.activity &&
      Math.abs(Date.parse(a.started_at) - Date.parse(b.started_at)) < 60000 &&
      a.duration_minutes === b.duration_minutes)
  );
}
export function stepSummary(rows: Step[], date: string) {
  const week = rows.filter((x) => x.logged_at >= shiftDate(date, -6) && x.logged_at <= date);
  const value = week.find((x) => x.logged_at === date)?.value;
  return {
    value,
    days: week.length,
    mean: week.length ? Math.round(week.reduce((sum, x) => sum + Number(x.value), 0) / week.length) : null,
  };
}

// The existing cardio column stores hundredths of a km. Preserve e.g. a 25 m pool length.
export function cardioDetails(km: number | null, notes: string | null) {
  const meters = km == null ? null : Math.round(km * 1000);
  if (!meters || meters % 10 === 0) return notes;
  return (notes ?? "") + "\n[FitApp:" + meters + "m]";
}
export function restoreDistance<T extends { distance_km: number | null; notes: string | null }>(row: T): T {
  const marker = row.notes?.match(/\n\[FitApp:(\d{1,7})m\]$/);
  if (!marker || Math.abs(Number(marker[1]) / 1000 - Number(row.distance_km)) > 0.0051) return row;
  return {
    ...row,
    distance_km: Number(marker[1]) / 1000,
    notes: row.notes?.slice(0, -marker[0].length) || null,
  };
}
