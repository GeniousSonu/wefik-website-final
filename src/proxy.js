import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export const config = {
  matcher: ["/login", "/portal", "/portal/:path*", "/api/admin/:path*"],
};

export async function proxy(request) {
  const { pathname } = request.nextUrl;
  const portalEnabled = process.env["NEXT_PUBLIC_PORTAL_ENABLED"] === "true";

  if (!portalEnabled) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    return NextResponse.rewrite(new URL("/not-found", request.url), {
      status: 404,
    });
  }

  const supabaseUrl = process.env["NEXT_PUBLIC_SUPABASE_URL"];
  const supabaseAnonKey = process.env["NEXT_PUBLIC_SUPABASE_ANON_KEY"];
  const isConfigured = Boolean(supabaseUrl && supabaseAnonKey);

  if (!isConfigured) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Authentication service unavailable." },
        { status: 503 }
      );
    }
    if (pathname.startsWith("/portal")) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/portal")) {
    const response = NextResponse.next();
    try {
      const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options)
            );
          },
        },
      });
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      if (error || !user) {
        return NextResponse.redirect(new URL("/login", request.url));
      }
      return response;
    } catch {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  return NextResponse.next();
}
