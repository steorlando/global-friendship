import { redirect } from "next/navigation";
import { ROLE_ROUTES } from "@/lib/auth/roles";
import { personalArea } from "@/lib/registration/server";

export default async function AccessPage() {
  const area = await personalArea();
  if (!area) redirect("/login");
  redirect(area.roles.length ? ROLE_ROUTES[area.roles[0]] : "/register");
}
