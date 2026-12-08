"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Lock, Mail, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  resetPasswordRequestSchema,
  updatePasswordSchema,
} from "@/lib/validations/auth";
import { formatZodError } from "@/lib/validations/helpers";
import { toSafeErrorMessage } from "@/lib/security/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SupabaseSetupBanner } from "@/components/auth/supabase-setup-banner";

interface ResetPasswordFormProps {
  supabaseConfigured: boolean;
  isUpdateMode: boolean;
}

export function ResetPasswordForm({
  supabaseConfigured,
  isUpdateMode,
}: ResetPasswordFormProps) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  );
  const [formError, setFormError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  async function handleRequestReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    if (!supabaseConfigured) {
      setFormError("Configure Supabase environment variables first.");
      return;
    }

    const parsed = resetPasswordRequestSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors(formatZodError(parsed.error).fieldErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(
        parsed.data.email,
        {
          redirectTo: `${window.location.origin}/api/auth/callback?next=/reset-password?mode=update`,
        }
      );

      if (error) {
        setFormError(toSafeErrorMessage(error, "Unable to initiate reset."));
        setIsSubmitting(false);
        return;
      }

      setSent(true);
      setIsSubmitting(false);
    } catch {
      setFormError("Unable to reach authentication service.");
      setIsSubmitting(false);
    }
  }

  async function handleUpdatePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const parsed = updatePasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setFieldErrors(formatZodError(parsed.error).fieldErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: parsed.data.password,
      });

      if (error) {
        setFormError(toSafeErrorMessage(error, "Unable to update password."));
        setIsSubmitting(false);
        return;
      }

      toast.success("Password updated successfully");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setFormError("Unable to update password. Please request a fresh link.");
      setIsSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div className="space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
        <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-400" />
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-white">
            Recovery instructions dispatched
          </h2>
          <p className="text-xs leading-relaxed text-stone-300">
            If an account matches{" "}
            <span className="font-mono text-champagne-300">{email}</span>, a secure
            password reset link has been sent.
          </p>
        </div>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Back to Sign In</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!supabaseConfigured && <SupabaseSetupBanner />}

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{formError}</span>
        </div>
      )}

      {isUpdateMode ? (
        <form onSubmit={handleUpdatePassword} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="new-password">New password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <Input
                id="new-password"
                type="password"
                placeholder="10+ chars with uppercase & number"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9"
                disabled={isSubmitting}
                required
              />
            </div>
            {fieldErrors.password && (
              <p className="text-[11px] text-rose-400">{fieldErrors.password}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm-new-password">Confirm new password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <Input
                id="confirm-new-password"
                type="password"
                placeholder="Repeat new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="pl-9"
                disabled={isSubmitting}
                required
              />
            </div>
            {fieldErrors.confirmPassword && (
              <p className="text-[11px] text-rose-400">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <Button type="submit" className="w-full h-10" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Updating password...
              </>
            ) : (
              "Set New Password"
            )}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleRequestReset} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="reset-email">Account email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <Input
                id="reset-email"
                type="email"
                autoComplete="email"
                placeholder="you@organization.io"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
                disabled={isSubmitting}
                required
              />
            </div>
            {fieldErrors.email && (
              <p className="text-[11px] text-rose-400">{fieldErrors.email}</p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full h-10"
            disabled={isSubmitting || !supabaseConfigured}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending recovery link...
              </>
            ) : (
              "Send Password Reset Link"
            )}
          </Button>
        </form>
      )}

      <div className="border-t border-white/[0.08] pt-4 text-center text-xs text-stone-400">
        Remembered your credentials?{" "}
        <Link
          href="/login"
          className="font-medium text-champagne-300 hover:text-champagne-200 transition-colors"
        >
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
