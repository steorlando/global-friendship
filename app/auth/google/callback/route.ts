import { finishGoogleSignIn } from "@/lib/auth/google-callback";

export async function GET(request: Request) {
  return finishGoogleSignIn(
    request,
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  );
}
