import { describe, it, vi, expect, afterEach } from "vitest";
import { POST as coach } from "../../app/api/coach/route";
import { POST as link } from "../../app/api/ellem/route";
import { noAccess } from "../dot";

const auth = vi.hoisted(() => vi.fn());
vi.mock("../server/coach-auth", async (imported) => ({
  ...(await imported<typeof import("../server/coach-auth")>()),
  coachAuth: auth,
}));
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
const input = { today, messages: [{ role: "user", content: "Koşu planlar mısın?" }] };
const req = (body: unknown) =>
  new Request("https://example.test/api/coach", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
function login(user: string) {
  vi.stubEnv("FITAPP_BRIDGE_SECRET", "f".repeat(48));
  vi.stubEnv("DEEPSEEK_API_KEY", "");
  const from = vi.fn();
  auth.mockResolvedValue({ user, sb: { from } });
  return from;
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  auth.mockReset();
});
describe("Dot HTTP boundary", () => {
  it("requires verified accounts before sending a message or pairing", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    auth.mockResolvedValue(null);
    expect((await coach(req(input))).status).toBe(401);
    expect((await link(req({ action: "pair", code: "ABCD".repeat(4) }))).status).toBe(401);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("blocks unpaired access before reading any summaries", async () => {
    const from = login("unpaired");
    const fetcher = vi.fn().mockResolvedValue(Response.json({ linked: false }));
    vi.stubGlobal("fetch", fetcher);
    const r = await coach(req({ ...input, access: { ...noAccess, training: true } }));
    expect(r.status).toBe(409);
    expect(from).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("limits the request to a verified link, strips conflicting plans and returns private responses", async () => {
    const from = login("paired");
    const slot = { date: today, time: "17:00", minutes: 45 };
    const answer = JSON.stringify({
      answer: "Koşu önerim",
      plans: [{ ...slot, sport: "running", detail: "Koş." }],
    });
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ linked: true, sharing: true, times: [slot] }))
      .mockResolvedValueOnce(Response.json({ answer }));
    vi.stubGlobal("fetch", fetcher);
    const r = await coach(req(input));
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(await r.json()).toMatchObject({ plans: [], answer: "Koşu önerim", provider: "DeepSeek" });
    const sent = JSON.parse(fetcher.mock.calls[1][1].body);
    expect(sent.messages[0].content).toContain("17:00");
    expect(sent.messages[1]).toEqual(input.messages[0]);
    expect(sent.action).toBe("coach");
    expect(from).not.toHaveBeenCalled();
  });
  it("does not send urgent symptom messages to an AI service", async () => {
    login("safety");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const res = await coach(
      req({ today, messages: [{ role: "user", content: "Göğsüm ağrıyor. Bugün koşayım mı?" }] }),
    );
    expect(await res.json()).toMatchObject({
      plans: [],
      provider: "FitApp",
      answer: expect.stringContaining("112"),
    });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("uses the standard provider interface when deployed with a direct key", async () => {
    login("direct");
    vi.stubEnv("FITAPP_BRIDGE_SECRET", "");
    vi.stubEnv("DEEPSEEK_API_KEY", "test-only");
    const plan = { date: today, time: "23:30", sport: "swimming", detail: "Yavaşça yüz.", minutes: 20 };
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        Response.json({
          choices: [{ message: { content: JSON.stringify({ answer: "Havuz", plans: [plan] }) } }],
        }),
      );
    vi.stubGlobal("fetch", fetcher);
    const r = await coach(req(input));
    expect(await r.json()).toMatchObject({ answer: "Havuz", plans: [plan] });
    expect(fetcher.mock.calls[0][0]).toBe("https://api.deepseek.com/chat/completions");
    expect(JSON.parse(fetcher.mock.calls[0][1].body).response_format.type).toBe("json_object");
  });
  it("does not sync calendar data after consent is revoked", async () => {
    const from = login("unsynced");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ linked: true, sharing: false })));
    const r = await link(req({ action: "sync", times: [{ minutes: 1440 }] }));
    expect(r.status).toBe(200);
    expect(from).not.toHaveBeenCalled();
  });
});
