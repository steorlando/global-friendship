import { requireAdminUser } from "@/lib/admin/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { loadCatalog } from "@/lib/registration/server";

export async function POST(request: Request) {
  const auth = await requireAdminUser();
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const label = typeof body?.label === "string" ? body.label.trim() : "";
  if (
    !label ||
    label.length > 90 ||
    !["city", "country", "rome"].includes(body.kind) ||
    (body.kind === "city" && !body.country)
  )
    return Response.json({}, { status: 400 });
  const { error } = await createSupabaseServiceClient().rpc(
    "save_registration_option",
    {
      kind: body.kind,
      label_input: label,
      parent_country: body.country || null,
      existing_group: body.id || null,
      active: body.enabled !== false,
    },
  );
  if (error)
    return Response.json({}, { status: error.code === "23505" ? 409 : 400 });
  return Response.json(await loadCatalog(true));
}
