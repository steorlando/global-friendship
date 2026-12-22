import { loadTourSettings } from "@/lib/tours/server";
import { Login } from "./login";

export default async function LoginPage() {
  const tours = await loadTourSettings().catch(() => null);
  let google = false;
  try {
    const response = await fetch(
      process.env.NEXT_PUBLIC_SUPABASE_URL + "/auth/v1/settings",
      {
        headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
        cache: "no-store",
        signal: AbortSignal.timeout(3500),
      },
    );
    google = response.ok && (await response.json()).external?.google === true;
  } catch {
    /* Password access remains available. */
  }
  return <Login tours={!!tours?.publicEnabled} google={google} />;
}
