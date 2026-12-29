import { describe, it, expect, vi, afterEach } from "vitest";
import { dotRequest, localAdvice, noAccess, readAnswer } from "../dot";
import { type Plan, conflicts, readPlan, validPlan } from "../sports";
import { summary } from "../server/summary";
import { type Account } from "../server/coach-auth";
import { relay, syncTimes } from "../server/ellem";
const today = "2025-08-02";
const slot = { date: today, time: "09:00", minutes: 40 };
const plan: Plan = { ...slot, sport: "running", detail: "Rahat tempoda koş." };
const request = { messages: [{ role: "user", content: "Bugün nasılım?" }], today };
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe("Dot coaching", () => {
  it("denies access by default and rejects forged roles or remote image URLs", () => {
    expect(dotRequest.parse(request).access).toEqual(noAccess);
    expect(dotRequest.safeParse({ ...request, messages: [{ role: "system", content: "x" }] }).success).toBe(
      false,
    );
    expect(dotRequest.safeParse({ ...request, image: "https://example.com/x" }).success).toBe(false);
    expect(dotRequest.safeParse({ ...request, messages: Array(11).fill(request.messages[0]) }).success).toBe(
      false,
    );
  });
  it("accepts a seven day horizon, excludes invalid, duplicated and midnight-crossing slots", () => {
    expect(validPlan([plan, { ...plan, date: "2025-08-08" }], today)).toBe(true);
    expect(validPlan([{ ...plan, date: "2025-08-09" }], today)).toBe(false);
    expect(validPlan([plan, plan], today)).toBe(false);
    expect(validPlan([{ ...plan, time: "23:32" }], today)).toBe(false);
    expect(readPlan("not-a-plan")).toBeNull();
    expect(readPlan(JSON.stringify({ ...plan, minutes: -2 }))).toBeNull();
  });
  it("rejects overlapping study sessions but permits touching boundaries", () => {
    expect(conflicts(plan, [{ ...slot, time: "08:20" }])).toBe(false);
    expect(conflicts(plan, [{ ...slot, time: "09:39" }])).toBe(true);
    const raw = JSON.stringify({ answer: "Öneri", plans: [plan] });
    expect(readAnswer(raw, today, [slot]).plans).toEqual([]);
    expect(readAnswer(raw, today, []).plans).toEqual([plan]);
    expect(
      readAnswer(JSON.stringify({ answer: "ok", plans: [{ ...plan, sport: "fake" }] }), today, []).plans,
    ).toEqual([]);
  });
  it("local suggestions account for fatigue, urgent symptoms and sport", () => {
    expect(localAdvice("Çok yorgunum", today).plans[0].sport).toBe("rest");
    expect(localAdvice("Yüzmek istiyorum", today).plans[0].sport).toBe("swimming");
    expect(localAdvice("Göğüs ağrısı ve nefes darlığı", today).plans).toEqual([]);
    expect(
      localAdvice("Koşu", today, { logged_at: today, energy: 1, soreness: 1, mood: 3, stress: 3 }).plans[0]
        .sport,
    ).toBe("rest");
  });
  it("queries no tables without opt-in and limits queries to selected categories", async () => {
    const q = {
      select: vi.fn().mockReturnThis(),
      match: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      throwOnError: vi.fn().mockResolvedValue({ data: [{ logged_at: today, value: 2580 }] }),
    };
    const from = vi.fn(() => q);
    const account = { user: "user-private", sb: { from } } as unknown as Account;
    expect(await summary(account, noAccess, today, "Europe/Istanbul")).toEqual({});
    expect(from).not.toHaveBeenCalled();
    const data = await summary(account, { ...noAccess, steps: true }, today, "Europe/Istanbul");
    expect(from).toHaveBeenCalledTimes(1);
    expect(from).toHaveBeenCalledWith("habit_logs");
    expect(q.select).toHaveBeenCalledWith("logged_at,value");
    expect(data).toEqual({ steps: [{ logged_at: today, value: 2580 }] });
  });
  it("shares only busy times and an opaque subject with ELLEM", async () => {
    vi.stubEnv("FITAPP_BRIDGE_SECRET", "x".repeat(48));
    const post = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ linked: true }) });
    vi.stubGlobal("fetch", post);
    const q = {
      select: vi.fn().mockReturnThis(),
      match: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      throwOnError: vi.fn().mockResolvedValue({
        data: [
          { logged_at: today, note: JSON.stringify(plan) },
          { logged_at: today, note: "private" },
        ],
      }),
    };
    await syncTimes({ user: "user-private", sb: { from: () => q } } as unknown as Account);
    const body = JSON.parse(post.mock.calls[0][1].body);
    expect(body).toEqual({ subject: expect.stringMatching(/^[0-9a-f]{64}$/), action: "sync", times: [slot] });
    expect(JSON.stringify(body)).not.toContain("user-private");
  });
  it("fails closed when ELLEM is not configured", async () => {
    vi.stubEnv("FITAPP_BRIDGE_SECRET", "");
    await expect(relay("s", "status")).rejects.toMatchObject({ status: 503 });
  });
});
