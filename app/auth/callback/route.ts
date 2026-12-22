import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ENTRY_COOKIE, entryDestination } from "@/lib/auth/post-login";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user?.email_confirmed_at) {
      const path = entryDestination(request.cookies.get(ENTRY_COOKIE)?.value);
      const response = NextResponse.redirect(new URL(path, request.url));
      response.cookies.set(ENTRY_COOKIE, "", {
        path: "/auth/callback",
        maxAge: 0,
      });
      return response;
    }
  }
  return NextResponse.redirect(new URL("/login?error=oauth", request.url));
}
