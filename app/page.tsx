import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function Home() {
  const client = await createSupabaseServerClient();
  const { data } = await client.auth.getUser();
  redirect(data.user?.email_confirmed_at ? "/access" : "/login");
}
