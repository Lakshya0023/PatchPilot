"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
  User,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { signupSchema } from "@/lib/validations/auth";
import { formatZodError } from "@/lib/validations/helpers";
import { toSafeErrorMessage } from "@/lib/security/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SupabaseSetupBanner } from "@/components/auth/supabase-setup-banner";

interface SignupFormProps {
  supabaseConfigured: boolean;
}

export function SignupForm({ supabaseConfigured }: SignupFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [organizationName, setOrganizationName] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  );
  const [formError, setFormError] = React.useState<string | null>(null);
  const [emailSent, setEmailSent] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    if (!supabaseConfigured) {
      setFormError("Configure Supabase environment variables before registering.");
      return;
    }

    const parsed = signupSchema.safeParse({
      fullName,
      email,
      organizationName,
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      setFieldErrors(formatted.fieldErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: `${window.location.origin}/api/auth/callback?next=/dashboard`,
          data: {
            full_name: parsed.data.fullName,
            organization_name: parsed.data.organizationName,
          },
        },
      });

      if (error) {
        setFormError(toSafeErrorMessage(error, "Unable to create account."));
        setIsSubmitting(false);
        return;
      }

      if (data.session) {
        toast.success("Workspace created and signed in");
        router.push("/dashboard");
        router.refresh();
        return;
      }

      setEmailSent(true);
      setIsSubmitting(false);
    } catch {
      setFormError("Unable to reach authentication service. Please try again.");
      setIsSubmitting(false);
    }
  }

  if (emailSent) {
    return (
      <div className="space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
        <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-400" />
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-white">
            Verify your email to activate workspace
          </h2>
          <p className="text-xs leading-relaxed text-stone-300">
            We sent a confirmation link to{" "}
            <span className="font-mono text-champagne-300">{email}</span>. Open the
            link to complete onboarding and access PatchPilot.
          </p>
        </div>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Return to Sign In</Link>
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

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="signup-name">Full name</Label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
            <Input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder="Aarav Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="pl-9"
              disabled={isSubmitting}
              required
            />
          </div>
          {fieldErrors.fullName && (
            <p className="text-[11px] text-rose-400">{fieldErrors.fullName}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="signup-org">Organization / Team name</Label>
          <div className="relative">
            <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
            <Input
              id="signup-org"
              type="text"
              placeholder="FinShield Engineering"
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              className="pl-9"
              disabled={isSubmitting}
              required
            />
          </div>
          {fieldErrors.organizationName && (
            <p className="text-[11px] text-rose-400">
              {fieldErrors.organizationName}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="signup-email">Work email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
            <Input
              id="signup-email"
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="signup-password">Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <Input
                id="signup-password"
                type="password"
                autoComplete="new-password"
                placeholder="10+ chars, Aa1"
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
            <Label htmlFor="signup-confirm">Confirm password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <Input
                id="signup-confirm"
                type="password"
                autoComplete="new-password"
                placeholder="Repeat password"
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
        </div>

        <p className="text-[11px] text-stone-500">
          Creates an isolated security organization with you as founding Admin.
        </p>

        <Button
          type="submit"
          className="w-full h-10"
          disabled={isSubmitting || !supabaseConfigured}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Provisioning workspace...
            </>
          ) : (
            "Create PatchPilot Workspace"
          )}
        </Button>
      </form>

      <div className="border-t border-white/[0.08] pt-4 text-center text-xs text-stone-400">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-champagne-300 hover:text-champagne-200 transition-colors"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
