import { createHmac } from "node:crypto";
import { type Slot, readPlan, planKey } from "../sports";
import { type Account } from "./coach-auth";
import { shiftDate } from "../dates";

export class BridgeFailure extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export type BridgeInfo = { linked: boolean; sharing?: boolean; configured?: boolean; times?: Slot[] };
export const hasBridge = () => Boolean(process.env.FITAPP_BRIDGE_SECRET);
export async function relay<T = BridgeInfo>(
  user: string,
  action: string,
  fields: Record<string, unknown> = {},
): Promise<T> {
  const key = process.env.FITAPP_BRIDGE_SECRET;
  if (!key) throw new BridgeFailure(503, "ELLEM bağlantısı bu sunucuda yapılandırılmamış.");
  const subject = createHmac("sha256", key)
    .update("fitapp:" + user)
    .digest("hex");
  const upstream = await fetch("https://ellem-yks.vercel.app/api/fitapp", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(action === "coach" ? 45500 : 11000),
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({ ...fields, subject, action }),
  });
  const result = await upstream.json().catch(() => null);
  if (!upstream.ok || !result)
    throw new BridgeFailure(
      upstream.status >= 400 ? upstream.status : 502,
      typeof result?.error === "string" ? result.error : "ELLEM’e ulaşılamadı.",
    );
  return result;
}
export async function syncTimes(account: Account) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  const { data } = await account.sb
    .from("habit_logs")
    .select("logged_at,note")
    .match({ user_id: account.user, habit_key: planKey })
    .gte("logged_at", today)
    .lte("logged_at", shiftDate(today, 6))
    .throwOnError();
  const times = (data ?? []).flatMap((row) => {
    const p = readPlan(row.note);
    return p && p.date === row.logged_at && p.sport !== "rest"
      ? [{ date: p.date, time: p.time, minutes: p.minutes }]
      : [];
  });
  return relay(account.user, "sync", { times });
}
