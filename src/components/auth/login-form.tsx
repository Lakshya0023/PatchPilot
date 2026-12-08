"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Mail, ArrowRight, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { loginSchema } from "@/lib/validations/auth";
import { formatZodError } from "@/lib/validations/helpers";
import { toSafeErrorMessage } from "@/lib/security/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SupabaseSetupBanner } from "@/components/auth/supabase-setup-banner";

interface LoginFormProps {
  supabaseConfigured: boolean;
  redirectTo?: string;
  callbackError?: boolean;
}

export function LoginForm({
  supabaseConfigured,
  redirectTo = "/dashboard",
  callbackError = false,
}: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  );
  const [formError, setFormError] = React.useState<string | null>(
    callbackError
      ? "Authentication verification failed or expired. Please sign in again."
      : null
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    if (!supabaseConfigured) {
      setFormError("Configure Supabase environment variables before signing in.");
      return;
    }

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      setFieldErrors(formatted.fieldErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error) {
        setFormError(toSafeErrorMessage(error, "Unable to sign in."));
        setIsSubmitting(false);
        return;
      }

      // Record security audit event (non-blocking if audit endpoint is rate-limited)
      await fetch("/api/auth/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "auth.login",
          metadata: { method: "password" },
        }),
      }).catch(() => undefined);

      toast.success("Signed in to PatchPilot");
      const safeTarget =
        redirectTo.startsWith("/") && !redirectTo.startsWith("//")
          ? redirectTo
          : "/dashboard";
      router.push(safeTarget);
      router.refresh();
    } catch {
      setFormError("Unable to reach authentication service. Please try again.");
      setIsSubmitting(false);
    }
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

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="login-email">Work email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="analyst@company.io"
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

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password</Label>
            <Link
              href="/reset-password"
              className="text-[11px] font-medium text-champagne-300 hover:text-champagne-200 transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••••••"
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

        <Button
          type="submit"
          className="w-full h-10"
          disabled={isSubmitting || !supabaseConfigured}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Verifying credentials...
            </>
          ) : (
            <>
              Sign in to Command Center
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </form>

      <div className="border-t border-white/[0.08] pt-4 text-center text-xs text-stone-400">
        New to PatchPilot?{" "}
        <Link
          href="/signup"
          className="font-medium text-champagne-300 hover:text-champagne-200 transition-colors"
        >
          Create a workspace account
        </Link>
      </div>
    </div>
  );
}
