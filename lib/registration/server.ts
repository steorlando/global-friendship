import { personalSections } from "@/lib/auth/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export async function verifiedAccount() {
  const client = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  const email = user?.email?.trim().toLowerCase();
  if (error || !email || !user?.email_confirmed_at) return null;
  return {
    user,
    email,
    service: createSupabaseServiceClient({ noStore: true }),
  };
}

export async function loadCatalog(admin = false) {
  const service = createSupabaseServiceClient({ noStore: true });
  const [countries, cities, rome] = await Promise.all([
    service.from("registration_countries").select("country").order("country"),
    service.from("registration_cities").select("country,city").order("city"),
    service
      .from("registration_rome_groups")
      .select("group_id,label,enabled")
      .order("label"),
  ]);
  if (countries.error || cities.error || rome.error)
    throw new Error("Registration catalogue unavailable");
  return {
    countries: countries.data.map((row) => row.country as string),
    cities: cities.data as { country: string; city: string }[],
    rome: rome.data.filter((row) => admin || row.enabled) as {
      group_id: string;
      label: string;
      enabled: boolean;
    }[],
  };
}

export async function personalArea() {
  const account = await verifiedAccount();
  if (!account) return null;
  const { user, service, email } = account;
  const [profiles, participants, people] = await Promise.all([
    service
      .from("profili")
      .select("ruolo")
      .eq("auth_user_id", user.id)
      .eq("email", email),
    service
      .from("partecipanti")
      .select("person_id")
      .eq("email", email)
      .is("deleted_at", null),
    service.from("people").select("id").eq("email", email),
  ]);
  if (profiles.error || participants.error || people.error)
    throw new Error("Unable to load account");
  return {
    roles: personalSections(
      profiles.data.map((p) => p.ruolo),
      participants.data.length > 0,
    ),
    canRegister:
      !participants.data.length ||
      people.data.some(
        (p) => !participants.data.some((a) => a.person_id === p.id),
      ),
  };
}
