import { redirect } from "next/navigation";
import { getServerTranslator } from "@/lib/i18n/server";
import { loadCatalog, verifiedAccount } from "@/lib/registration/server";
import { AccountForm, RegistrationForm } from "./registration-form";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string }>;
}) {
  const auth = await verifiedAccount();
  if (!auth) redirect("/login");
  const { email, service } = auth;
  const { person } = await searchParams;
  const { t } = await getServerTranslator();
  const [profiles, active] = await Promise.all([
    service
      .from("people")
      .select("id,nome,cognome")
      .eq("email", email)
      .order("nome"),
    service
      .from("partecipanti")
      .select("person_id")
      .eq("email", email)
      .is("deleted_at", null),
  ]);
  if (profiles.error || active.error)
    throw new Error("Unable to load profiles");
  const remaining = profiles.data.filter(
    (p) => !active.data.some((a) => a.person_id === p.id),
  );
  if (active.data.length && !remaining.length)
    redirect("/dashboard/partecipante");
  const chosen =
    remaining.find((p) => p.id === person) ||
    (remaining.length === 1 && !active.data.length ? remaining[0] : null);
  if (!chosen)
    return (
      <section className="mx-auto max-w-lg space-y-4 px-5 py-10">
        <p className="font-semibold text-indigo-700">Madrid 2027 · {email}</p>
        {!profiles.data.length ? (
          <AccountForm email={email} />
        ) : (
          <>
            <h2 className="text-xl font-bold">
              {t("participant.form.selectParticipant")}
            </h2>
            {active.data.length > 0 && (
              <a
                className="block rounded-xl bg-indigo-700 p-4 text-white"
                href="/dashboard/partecipante"
              >
                {t("registration.current")} →
              </a>
            )}
            {remaining.map((p) => (
              <a
                href={"/register?person=" + p.id}
                key={p.id}
                className="block rounded-xl border border-slate-200 bg-white p-4 font-medium hover:border-indigo-500"
              >
                {p.nome} {p.cognome} · {t("registration.join")} →
              </a>
            ))}
          </>
        )}
      </section>
    );
  const [profile, document, catalog] = await Promise.all([
    service
      .from("people")
      .select(
        'id,nome,cognome,data_nascita,luogo_nascita,sesso,telefono,nazione,paese_residenza,"città",rome_group_id,esigenze_alimentari,allergie,disabilita_accessibilita,difficolta_accessibilita,staff_preferences,source_edition',
      )
      .eq("email", email)
      .eq("id", chosen.id)
      .single(),
    service
      .from("person_documents")
      .select("details")
      .eq("person_id", chosen.id)
      .maybeSingle(),
    loadCatalog(),
  ]);
  if (profile.error || document.error)
    throw new Error("Unable to load personal details");
  return (
    <RegistrationForm
      key={chosen.id}
      profile={profile.data}
      email={email}
      catalog={catalog}
      documentDraft={document.data?.details ?? {}}
    />
  );
}
