import { z } from "zod";
import { coachAuth, response, fail } from "../../../lib/server/coach-auth";
import { BridgeFailure, hasBridge, relay, syncTimes } from "../../../lib/server/ellem";
const request = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("pair"),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-F0-9]{16}$/),
  }),
  z.object({ action: z.literal("sync") }),
  z.object({ action: z.literal("unlink") }),
  z.object({ action: z.literal("status") }),
]);
export async function POST(req: Request) {
  try {
    if (!req.headers.get("content-type")?.startsWith("application/json")) return fail("JSON gerekli.", 415);
    const parsed = request.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail("16 karakterlik eşleştirme kodunu kontrol et.", 400);
    const account = await coachAuth(req);
    if (!account) return fail("Önce FitApp hesabına giriş yap.", 401);
    const op = parsed.data;
    const direct = Boolean(process.env.DEEPSEEK_API_KEY);
    if (!hasBridge() && op.action === "status") return response({ linked: false, direct });
    if (op.action === "sync") {
      const state = await relay(account.user, "status");
      if (!state.sharing) return response({ ...state, direct });
      return response({ ...(await syncTimes(account)), direct });
    }
    const state = await relay(account.user, op.action, op.action === "pair" ? { code: op.code } : {});
    return response({ ...state, direct });
  } catch (e) {
    return e instanceof BridgeFailure
      ? fail(e.message, e.status)
      : fail("ELLEM’e bağlanılamadı. Tekrar dene.", 502);
  }
}
