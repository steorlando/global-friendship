import { redirect } from "next/navigation";
import { requireAdminUser } from "@/lib/admin/auth";
import { loadCatalog } from "@/lib/registration/server";
import { CatalogEditor } from "./catalog-editor";

export default async function Page() {
  const auth = await requireAdminUser();
  if ("errorResponse" in auth) redirect("/login");
  return <CatalogEditor initial={await loadCatalog(true)} />;
}
