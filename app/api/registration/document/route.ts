import { verifiedAccount } from "@/lib/registration/server";
import { readDocument } from "@/lib/registration/validation";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return new Response(null, { status: 403 });
  const auth = await verifiedAccount();
  if (!auth) return new Response(null, { status: 401 });
  const form = await request.formData();
  const { service, email, user } = auth;
  const { data: participant } = await service
    .from("partecipanti")
    .select("person_id,people!inner(email)")
    .eq("id", String(form.get("participantId")))
    .eq("email", email)
    .eq("people.email", email)
    .eq("user_id", user.id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!participant) return new Response(null, { status: 403 });
  const { data: settings, error } = await service
    .from("admin_event_settings")
    .select("hostel_check_in_enabled")
    .single();
  if (error || settings.hostel_check_in_enabled)
    return new Response(null, { status: 409 });
  try {
    const { error: saveError } = await service.from("person_documents").upsert({
      person_id: participant.person_id,
      details: readDocument(form),
      updated_at: new Date().toISOString(),
    });
    return new Response(null, { status: saveError ? 500 : 204 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
