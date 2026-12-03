import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "./app/middleware";

export async function proxy(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const isLoginPage = request.nextUrl.pathname === "/login";
  const isAuthCallback = request.nextUrl.pathname === "/auth/callback";

  if (!supabaseUrl || !supabaseKey) {
    if (isLoginPage) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const { supabase, supabaseResponse } = createClient(request);
  const { data, error } = await supabase.auth.getClaims();

  if (error) {
    throw error;
  }

  const isAuthenticated = Boolean(data?.claims);

  if (!isAuthenticated && !isLoginPage && !isAuthCallback) {
    const response = NextResponse.redirect(new URL("/login", request.url));
    supabaseResponse.cookies
      .getAll()
      .forEach((cookie) => response.cookies.set(cookie));
    return response;
  }

  if (isAuthenticated && isLoginPage) {
    const response = NextResponse.redirect(new URL("/", request.url));
    supabaseResponse.cookies
      .getAll()
      .forEach((cookie) => response.cookies.set(cookie));
    return response;
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
