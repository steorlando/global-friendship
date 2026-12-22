import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user?.email_confirmed_at) {
      return NextResponse.redirect(new URL("/access", request.url));
    }
  }
  return NextResponse.redirect(new URL("/login?error=oauth", request.url));
}
