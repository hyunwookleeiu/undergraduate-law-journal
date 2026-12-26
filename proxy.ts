import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "./lib/env";

/** Keeps the admin session fresh and sends signed-out people to the login page. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const db = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await db.auth.getUser();
  if (!data.user) {
    const login = NextResponse.redirect(new URL("/login", request.url));
    response.cookies.getAll().forEach((c) => login.cookies.set(c));
    return login;
  }
  return response;
}

export const config = { matcher: ["/admin/:path*", "/password"] };
