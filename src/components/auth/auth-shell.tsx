import Link from "next/link";
import { Database, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { SecurityScene } from "@/components/three/security-scene";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const SECURITY_PILLARS = [
  {
    icon: ShieldCheck,
    title: "Database-Enforced Multi-Tenant RLS",
    short: "Tenant-isolated RLS",
    desc: "Organization boundaries enforced directly in PostgreSQL Row Level Security policies.",
  },
  {
    icon: Lock,
    title: "Server-Verified RBAC Controls",
    short: "Server-verified RBAC",
    desc: "Admin, Security Analyst, and Developer permissions validated server-side on every mutation.",
  },
  {
    icon: Database,
    title: "Tamper-Evident Audit Logging",
    short: "Tamper-evident audit log",
    desc: "Append-only SQL triggers track project, vulnerability, auth, and role changes.",
  },
];

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="relative min-h-screen">
      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
        <header className="glass glass-rim relative flex items-center justify-between rounded-full py-2 pl-3 pr-4">
          <Link
            href="/"
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne-300/70"
          >
            <BrandLogo size="sm" />
          </Link>
          <span className="hidden items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[11px] font-medium text-emerald-200 sm:inline-flex">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]" />
            All systems secure
          </span>
        </header>

        <main className="my-10 grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <section className="stagger hidden pr-4 lg:col-span-6 lg:block">
            <SecurityScene variant="compact" className="-mx-6 -mt-4 h-72" />
            <p className="mb-4 mt-2 inline-flex items-center gap-2.5 text-[11px] font-medium uppercase tracking-[0.24em] text-champagne-200">
              <Sparkles className="h-3.5 w-3.5" />
              Zero-trust vulnerability command
            </p>
            <h1 className="font-display text-5xl leading-[0.98] xl:text-6xl">
              <span className="text-gradient">Ship secure software,</span>{" "}
              <em className="text-gradient-accent">beautifully.</em>
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-stone-400">
              Project risk tracking, CVSS-guided triage, developer remediation
              and immutable audit trails — in one calm, focused workspace.
            </p>
            <div className="mt-6 flex max-w-lg flex-wrap gap-2.5">
              {SECURITY_PILLARS.map((item) => (
                <span
                  key={item.title}
                  title={item.desc}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1.5 pl-1.5 pr-3.5 text-xs text-stone-200 shadow-[inset_0_1px_0_rgba(255,248,235,0.08)]"
                >
                  <span className="chip-3d flex h-6 w-6 items-center justify-center rounded-full text-champagne-200">
                    <item.icon className="h-3 w-3" />
                  </span>
                  {item.short}
                </span>
              ))}
            </div>
          </section>

          <section className="animate-fade-up lg:col-span-6">
            <div className="relative mx-auto w-full max-w-md">
              {/* light bloom behind the glass card */}
              <div
                aria-hidden="true"
                className="absolute -inset-6 rounded-[40px] bg-[radial-gradient(60%_50%_at_50%_0%,rgba(201,164,106,0.4),transparent_70%)] blur-2xl"
              />
              <div className="glass glass-rim relative rounded-[32px] p-8">
                <div className="mb-7 space-y-2">
                  <h1 className="font-display text-gradient text-4xl">
                    {title}
                  </h1>
                  <p className="text-[13px] leading-relaxed text-stone-400">
                    {subtitle}
                  </p>
                </div>
                {children}
              </div>
            </div>
          </section>
        </main>

        <footer className="flex flex-col items-center justify-between gap-2 border-t border-white/[0.06] pt-5 text-[11px] text-stone-500 sm:flex-row">
          <span>PatchPilot — Vulnerability Management &amp; Secure SDLC</span>
          <span>TLS • RLS Isolation • Server-Enforced RBAC</span>
        </footer>
      </div>
    </div>
  );
}
