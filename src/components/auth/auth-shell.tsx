import Link from "next/link";
import { Database, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const SECURITY_PILLARS = [
  {
    icon: ShieldCheck,
    title: "Database-Enforced Multi-Tenant RLS",
    desc: "Organization boundaries enforced directly in PostgreSQL Row Level Security policies.",
    tone: "text-sky-200 bg-sky-400/15",
  },
  {
    icon: Lock,
    title: "Server-Verified RBAC Controls",
    desc: "Admin, Security Analyst, and Developer permissions validated server-side on every mutation.",
    tone: "text-blue-200 bg-blue-500/20",
  },
  {
    icon: Database,
    title: "Tamper-Evident Audit Logging",
    desc: "Append-only SQL triggers track project, vulnerability, auth, and role changes.",
    tone: "text-teal-200 bg-teal-400/15",
  },
];

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="relative min-h-screen">
      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
        <header className="glass glass-rim relative flex items-center justify-between rounded-full py-2 pl-3 pr-4">
          <Link
            href="/"
            className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300/70"
          >
            <BrandLogo size="sm" />
          </Link>
          <span className="hidden items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-[11px] font-medium text-emerald-200 sm:inline-flex">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]" />
            All systems secure
          </span>
        </header>

        <main className="my-10 grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <section className="stagger hidden space-y-6 pr-6 lg:col-span-6 lg:block">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-medium text-sky-200 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              Zero-Trust Vulnerability Command
            </div>
            <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight text-white xl:text-5xl">
              Ship secure software,{" "}
              <span className="text-gradient-accent">beautifully.</span>
            </h1>
            <p className="max-w-md text-[15px] leading-relaxed text-slate-400">
              PatchPilot unifies project risk tracking, CVSS-guided triage,
              developer remediation workflows, and immutable compliance audit
              trails in one calm, focused workspace.
            </p>
            <div className="max-w-lg space-y-3">
              {SECURITY_PILLARS.map((item) => (
                <div
                  key={item.title}
                  className="glass glass-rim relative flex items-start gap-3.5 rounded-2xl p-4 transition-transform duration-500 ease-[cubic-bezier(0.22,1.2,0.36,1)] hover:translate-x-1.5"
                >
                  <div
                    className={`chip-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${item.tone}`}
                  >
                    <item.icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-medium text-white">
                      {item.title}
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="animate-fade-up lg:col-span-6">
            <div className="relative mx-auto w-full max-w-md">
              {/* light bloom behind the glass card */}
              <div
                aria-hidden="true"
                className="absolute -inset-6 rounded-[40px] bg-[radial-gradient(60%_50%_at_50%_0%,rgba(37,99,235,0.4),transparent_70%)] blur-2xl"
              />
              <div className="glass glass-rim relative rounded-[32px] p-8">
                <div className="mb-7 space-y-2">
                  <h1 className="text-gradient text-2xl font-semibold tracking-tight">
                    {title}
                  </h1>
                  <p className="text-[13px] leading-relaxed text-slate-400">
                    {subtitle}
                  </p>
                </div>
                {children}
              </div>
            </div>
          </section>
        </main>

        <footer className="flex flex-col items-center justify-between gap-2 border-t border-white/[0.06] pt-5 text-[11px] text-slate-500 sm:flex-row">
          <span>PatchPilot — Vulnerability Management &amp; Secure SDLC</span>
          <span>TLS • RLS Isolation • Server-Enforced RBAC</span>
        </footer>
      </div>
    </div>
  );
}
