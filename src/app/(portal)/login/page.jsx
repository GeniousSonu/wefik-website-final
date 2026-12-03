import { isSupabaseConfigured } from "@/lib/auth/server";
import LoginClient from "./LoginClient";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return <LoginClient configured={isSupabaseConfigured()} />;
}
