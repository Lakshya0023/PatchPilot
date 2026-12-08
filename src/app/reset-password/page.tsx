import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reset Password",
};

interface ResetPasswordPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const params = await searchParams;
  const isUpdateMode = params.mode === "update";

  return (
    <AuthShell
      title={isUpdateMode ? "Set a new password" : "Reset your password"}
      subtitle={
        isUpdateMode
          ? "Choose a strong new password (10+ characters with uppercase and numeric digits)."
          : "Enter your account email and we will send a single-use recovery link."
      }
    >
      <ResetPasswordForm
        supabaseConfigured={isSupabaseConfigured()}
        isUpdateMode={isUpdateMode}
      />
    </AuthShell>
  );
}
