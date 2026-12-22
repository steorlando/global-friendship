import { createHmac, randomInt } from "node:crypto";
import { sendGmailTextEmail } from "@/lib/email/gmail";
import { loadEmailSenderRuntimeSettings } from "@/lib/email/settings";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const error = (status: number) => Response.json({ ok: false }, { status });
function digest(value: string) {
  return createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY!)
    .update("gf-account-v1:" + value)
    .digest("hex");
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return error(400);
  const input = await request.json().catch(() => null);
  const mail =
    typeof input?.email === "string" ? input.email.toLowerCase().trim() : "";
  if (
    mail.length > 254 ||
    !/^[^\s@,;<>:"\\]+@[^\s@,;<>:"\\]+\.[^\s@,;<>:"\\]+$/.test(mail)
  )
    return error(400);
  const service = createSupabaseServiceClient();
  if (input.action === "start" || input.action === "recover") {
    const code = String(randomInt(10000000, 100000000));
    const ip =
      request.headers.get("x-vercel-forwarded-for") ??
      request.headers.get("x-forwarded-for") ??
      "local";
    const code_digest = digest(mail + ":" + code);
    const { data, error: challengeError } = await service.rpc(
      "request_account_code",
      {
        mail,
        code_digest,
        ip_hash: digest(ip),
        recovery: input.action === "recover",
      },
    );
    if (challengeError) return error(503);
    if (data === "limited") return error(429);
    if (data === "send") {
      try {
        const credentials = await loadEmailSenderRuntimeSettings(service);
        const italian = input.locale === "it";
        const spanish = input.locale === "es";
        const title = italian
          ? "Conferma la tua email"
          : spanish
            ? "Confirma tu correo"
            : "Confirm your email";
        const message = italian
          ? "Ti invitiamo a Global Friendship Madrid 2027. Inserisci questo codice sul portale per confermare la tua email e scegliere la password. Il codice vale 15 minuti. Se non hai fatto questa richiesta, ignora il messaggio."
          : spanish
            ? "Te invitamos a Global Friendship Madrid 2027. Introduce este código en el portal para verificar tu correo y elegir tu contraseña. Caduca en 15 minutos. Si no lo has solicitado, ignora este mensaje."
            : "You are invited to Global Friendship Madrid 2027. Enter this code in the portal to verify your email and set your password. It expires in 15 minutes. If you did not request it, ignore this message.";
        await sendGmailTextEmail(
          {
            to: mail,
            from: credentials.senderEmail,
            subject: "Global Friendship Madrid 2027 · " + title,
            text:
              message +
              "\n\n" +
              code +
              "\n\nhttps://portal.globalfriendship.eu/login",
          },
          credentials,
        );
      } catch {
        await service
          .from("account_challenges")
          .delete()
          .eq("email", mail)
          .eq("digest", code_digest);
        return error(503);
      }
    }
    return Response.json({ step: data === "password" ? "password" : "verify" });
  }
  if (
    input.action !== "verify" ||
    typeof input.password !== "string" ||
    input.password.length < 10 ||
    Buffer.byteLength(input.password) > 72 ||
    typeof input.code !== "string" ||
    !/^\d{8}$/.test(input.code)
  )
    return error(400);
  const { data, error: verificationError } = await service.rpc(
    "consume_account_code",
    {
      mail,
      code_digest: digest(mail + ":" + input.code),
    },
  );
  if (verificationError) return error(503);
  if (!data) return error(403);
  const credentials = { password: input.password, email_confirm: true };
  const result = data.id
    ? await service.auth.admin.updateUserById(data.id, credentials)
    : await service.auth.admin.createUser({ email: mail, ...credentials });
  if (result.error || !result.data.user) return error(503);
  const { error: saveError } = await service.from("password_accounts").upsert({
    account_id: result.data.user.id,
    activated_at: new Date().toISOString(),
  });
  if (saveError) return error(503);
  return Response.json({ ok: true });
}
