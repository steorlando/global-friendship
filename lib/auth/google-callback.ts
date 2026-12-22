const portal = "https://portal.globalfriendship.eu";
const failure = portal + "/login?error=oauth";

// Google returns to the branded portal. Only GoTrue can validate the provider
// state and exchange the Google code. The browser then finishes PKCE as usual.
export async function finishGoogleSignIn(
  request: Request,
  supabaseUrl: string,
  send: typeof fetch = fetch,
) {
  const redirect = (location: string) =>
    new Response(null, {
      status: 303,
      headers: {
        Location: location,
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  const params = new URL(request.url).searchParams;
  if (
    !params.get("state") ||
    params.getAll("state").length !== 1 ||
    params.getAll("code").length !== 1 ||
    !params.get("code") ||
    params.has("error")
  )
    return redirect(failure);

  try {
    const target = new URL("/auth/v1/callback", supabaseUrl);
    if (target.protocol !== "https:" || target.origin === portal)
      return redirect(failure);
    target.searchParams.set("state", params.get("state")!);
    target.searchParams.set("code", params.get("code")!);
    const result = await send(target, {
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    const next = new URL(result.headers.get("location") ?? failure);
    const code = next.searchParams.get("code");
    if (
      result.status < 300 ||
      result.status >= 400 ||
      next.origin !== portal ||
      next.pathname !== "/auth/callback" ||
      next.searchParams.has("error") ||
      !code ||
      next.searchParams.getAll("code").length !== 1
    )
      return redirect(failure);

    const destination = new URL("/auth/callback", portal);
    destination.searchParams.set("code", code);
    return redirect(destination.href);
  } catch {
    return redirect(failure);
  }
}
