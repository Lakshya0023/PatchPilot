import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign In",
};

interface LoginPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const redirectTo =
    typeof params.redirectTo === "string" ? params.redirectTo : "/dashboard";
  const callbackError = params.error === "auth_callback_failed";

  return (
    <AuthShell
      title="Sign in to PatchPilot"
      subtitle="Access your organization's vulnerability command center, active projects, and triage queues."
    >
      <LoginForm
        supabaseConfigured={isSupabaseConfigured()}
        redirectTo={redirectTo}
        callbackError={callbackError}
      />
    </AuthShell>
  );
}
