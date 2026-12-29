export const apiBase = (process.env.EXPO_PUBLIC_API_BASE_URL || "https://fitapp-pi-eosin.vercel.app").replace(
  /\/$/,
  "",
);
export const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export const sports = {
  swimming: "Yüzme",
  running: "Koşu",
  cycling: "Bisiklet",
  fitness: "Fitness",
  walking: "Yürüyüş",
  rest: "Dinlenme",
};
export type Plan = {
  date: string;
  time: string;
  minutes: number;
  sport: keyof typeof sports;
  detail: string;
};
export type LinkInfo = {
  linked: boolean;
  configured?: boolean;
  direct?: boolean;
  sharing?: boolean;
  times?: Pick<Plan, "date" | "time" | "minutes">[];
};
export async function post<T>(path: "ellem" | "coach", token: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 56000);
  try {
    const response = await fetch(apiBase + "/api/" + path, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.error || "İşlem tamamlanamadı.");
    return data;
  } finally {
    clearTimeout(timeout);
  }
}
export function pace(sport: string, minutes: number, km: number) {
  if (!(minutes > 0 && km > 0 && isFinite(km) && isFinite(minutes))) return "";
  if (sport === "cycling") return ((km * 60) / minutes).toFixed(1).replace(".", ",") + " km/sa";
  const seconds = Math.round((minutes * 60) / km / (sport === "swimming" ? 10 : 1));
  return (
    Math.floor(seconds / 60) +
    ":" +
    String(seconds % 60).padStart(2, "0") +
    (sport === "swimming" ? " /100 m" : " /km")
  );
}
export function overlaps(plan: Plan, info: LinkInfo) {
  const min = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  return (
    plan.sport !== "rest" &&
    info.times?.some(
      (t) =>
        t.date === plan.date &&
        min(t.time) < min(plan.time) + plan.minutes &&
        min(t.time) + t.minutes > min(plan.time),
    )
  );
}
