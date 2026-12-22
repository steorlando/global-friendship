import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import {
  ROLE_ROUTES,
  canOpenSection,
  personalSections,
  AVAILABLE_ROLES,
} from "@/lib/auth/roles";

function pathMatches(path: string, basePath: string): boolean {
  return path === basePath || path.startsWith(`${basePath}/`);
}

function clearSupabaseCookies(req: NextRequest, res: NextResponse): void {
  const authCookies = req.cookies
    .getAll()
    .map((cookie) => cookie.name)
    .filter((name) => name.startsWith("sb-"));

  for (const name of authCookies) {
    res.cookies.set(name, "", { path: "/", maxAge: 0 });
  }
}

export async function middleware(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return NextResponse.next();
  }

  const res = NextResponse.next();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return req.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          res.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user?.email_confirmed_at) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/login";
    if (req.nextUrl.pathname === `${ROLE_ROUTES.partecipante}/tours`) {
      loginUrl.searchParams.set("next", req.nextUrl.pathname);
    } else {
      loginUrl.searchParams.set("redirectedFrom", req.nextUrl.pathname);
    }
    const redirect = NextResponse.redirect(loginUrl);
    clearSupabaseCookies(req, redirect);
    return redirect;
  }

  const path = req.nextUrl.pathname;
  const email = (user.email ?? "").trim().toLowerCase();
  if (!email) {
    return NextResponse.redirect(new URL("/login?error=role_lookup", req.url));
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  let profileRows: Array<{ ruolo: string | null }> | null = null;
  let profileError: { message?: string } | null = null;
  if (serviceKey) {
    const service = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await service
      .from("profili")
      .select("ruolo")
      .eq("auth_user_id", user.id)
      .eq("email", email);
    profileRows = (data as Array<{ ruolo: string | null }> | null) ?? null;
    profileError = error;
  } else {
    const { data, error } = await supabase
      .from("profili")
      .select("ruolo")
      .eq("auth_user_id", user.id)
      .eq("email", email);
    profileRows = (data as Array<{ ruolo: string | null }> | null) ?? null;
    profileError = error;
  }

  if (profileError) {
    return NextResponse.redirect(new URL("/login?error=role_lookup", req.url));
  }
  if (path === "/dashboard")
    return NextResponse.redirect(new URL("/access", req.url));
  const section = AVAILABLE_ROLES.find((role) =>
    pathMatches(path, ROLE_ROUTES[role]),
  );
  if (!section) return res;
  if (section === "partecipante") {
    if (!serviceKey) return NextResponse.redirect(new URL("/login", req.url));
    const service = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const check = await service
      .from("partecipanti")
      .select("id")
      .eq("email", email)
      .is("deleted_at", null)
      .limit(1);
    if (!check.data?.length)
      return NextResponse.redirect(new URL("/register", req.url));
    return res;
  }
  const roles = personalSections(
    (profileRows ?? []).map((row) => row.ruolo),
    false,
  );
  if (!canOpenSection(section, roles))
    return NextResponse.redirect(new URL("/access", req.url));
  return res;
}

export const config = { matcher: ["/dashboard/:path*"] };
