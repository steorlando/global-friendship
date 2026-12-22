import { after } from "next/server";
import { verifiedAccount, loadCatalog } from "@/lib/registration/server";
import { readRegistration, readText } from "@/lib/registration/validation";
import { sendGmailTextEmail } from "@/lib/email/gmail";
import { loadEmailSenderRuntimeSettings } from "@/lib/email/settings";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return new Response(null, { status: 403 });
  const auth = await verifiedAccount();
  if (!auth) return new Response(null, { status: 401 });
  const { service, email, user } = auth;
  try {
    const data = await request.formData();
    if (data.get("action") === "person") {
      const nome = readText(data, "name", 120, true);
      const cognome = readText(data, "surname", 120, true);
      const { data: row, error } = await service
        .from("people")
        .insert({ email, nome, cognome })
        .select("id")
        .single();
      if (error) throw error;
      return Response.json({ person: row.id });
    }
    const person = readText(data, "person", 36, true);
    const { form, staff } = readRegistration(data, await loadCatalog());
    const { data: id, error } = await service.rpc("register_for_madrid", {
      account: user.id,
      person,
      form,
      staff,
    });
    if (error?.code === "23505")
      return Response.json(
        { error: "registration.duplicate" },
        { status: 409 },
      );
    if (error || !id) throw error;
    after(async () => {
      try {
        const credentials = await loadEmailSenderRuntimeSettings();
        await sendGmailTextEmail(
          {
            to: email,
            from: credentials.senderEmail,
            subject: "Global Friendship · Madrid 2027",
            text: "Thank you for registering for Global Friendship in Madrid, 27–29 August 2027.\nGrazie per la tua iscrizione a Madrid.\n\nhttps://portal.globalfriendship.eu",
          },
          credentials,
        );
      } catch {
        console.warn("Registration saved. Confirmation email delivery failed.");
      }
    });
    return Response.json({ id });
  } catch (e) {
    const invalid = e instanceof Error && e.message.startsWith("registration.");
    if (!invalid)
      console.error("Registration failed", (e as { code?: string })?.code);
    return Response.json(
      { error: invalid ? e.message : "participant.form.saveError" },
      { status: invalid ? 400 : 500 },
    );
  }
}
