import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next({ request });

  // Supabase may refresh an expired access token while validating the user.
  // Keep both the request cookies (for this render) and response cookies
  // (for the browser's next request) in sync.
  let supabaseResponse = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const protectedPath =
    pathname.startsWith("/profile") ||
    pathname.startsWith("/food") ||
    pathname.startsWith("/insights") ||
    pathname.startsWith("/health") ||
    pathname.startsWith("/training") ||
    pathname.startsWith("/progress") ||
    pathname.startsWith("/habits") ||
    pathname.startsWith("/coach") ||
    pathname.startsWith("/reports");

  if (protectedPath && !user) {
    const destination = request.nextUrl.clone();
    destination.pathname = "/auth";
    destination.searchParams.set("next", pathname + request.nextUrl.search);

    const redirectResponse = NextResponse.redirect(destination);

    // A redirect is a new response. Copy refreshed/cleared auth cookies onto
    // it, otherwise the browser and the server can disagree about the session.
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie);
    });

    return redirectResponse;
  }

  return supabaseResponse;
}

export const config = {
  runtime: "nodejs",
  matcher: [
    "/profile/:path*",
    "/food/:path*",
    "/insights/:path*",
    "/training/:path*",
    "/health/:path*",
    "/progress/:path*",
    "/habits/:path*",
    "/coach/:path*",
    "/reports/:path*",
  ],
};
