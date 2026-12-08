import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create Workspace",
};

export default function SignupPage() {
  return (
    <AuthShell
      title="Create your security workspace"
      subtitle="Register an account and provision an isolated organization boundary backed by PostgreSQL RLS."
    >
      <SignupForm supabaseConfigured={isSupabaseConfigured()} />
    </AuthShell>
  );
}
