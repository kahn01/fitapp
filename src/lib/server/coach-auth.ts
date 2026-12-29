import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const response = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export const fail = (error: string, status: number) => response({ error }, status);

export async function coachAuth(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const bearer = req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!bearer && req.headers.get("sec-fetch-site") === "cross-site") return null;
  const jar = await cookies();
  const sb = bearer
    ? createClient(url, key, {
        global: { headers: { Authorization: "Bearer " + bearer } },
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      })
    : createServerClient(url, key, {
        cookies: {
          getAll: () => jar.getAll(),
          setAll: (items) => items.forEach(({ name, value, options }) => jar.set(name, value, options)),
        },
      });
  const result = await sb.auth.getUser(bearer);
  if (result.error || !result.data.user) return null;
  return { sb, user: result.data.user.id };
}
export type Account = NonNullable<Awaited<ReturnType<typeof coachAuth>>>;
