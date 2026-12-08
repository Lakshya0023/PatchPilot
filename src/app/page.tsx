import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FolderGit2,
  Lock,
  ScrollText,
  ShieldAlert,
  Users,
} from "lucide-react";
import { getAuthContext } from "@/lib/auth/context";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { HeroOrb } from "@/components/ui/hero-orb";
import { TiltCard } from "@/components/ui/tilt-card";

export const dynamic = "force-dynamic";

const CAPABILITIES = [
  {
    icon: ShieldAlert,
    tone: "text-sky-200 bg-sky-400/15",
    glow: "rgba(56,189,248,0.45)",
    title: "Vulnerability Lifecycle & CVSS Triage",
    description:
      "Track Critical through Informational findings with CVSS v3.1 scoring bands, CWE classification, component attribution, and remediation notes.",
  },
  {
    icon: FolderGit2,
    tone: "text-blue-200 bg-blue-500/20",
    glow: "rgba(59,130,246,0.55)",
    title: "SDLC Project Posture",
    description:
      "Monitor production, staging, and internal applications with live open/resolved risk counts and assigned engineering owners.",
  },
  {
    icon: BarChart3,
    tone: "text-teal-200 bg-teal-400/15",
    glow: "rgba(45,212,191,0.45)",
    title: "Live Database Risk Analytics",
    description:
      "Visualize severity distributions, discovery vs. resolution velocity, and project-level risk concentration directly from PostgreSQL.",
  },
  {
    icon: Lock,
    tone: "text-sky-200 bg-sky-400/15",
    glow: "rgba(56,189,248,0.45)",
    title: "Tenant-Isolated RLS & RBAC",
    description:
      "Admin, Security Analyst, and Developer permissions enforced both in Next.js server handlers and Supabase PostgreSQL Row Level Security.",
  },
  {
    icon: ScrollText,
    tone: "text-blue-200 bg-blue-500/20",
    glow: "rgba(59,130,246,0.55)",
    title: "Immutable Security Audit Trail",
    description:
      "Database triggers capture every project, finding, authentication, and membership event in an append-only audit log.",
  },
  {
    icon: Users,
    tone: "text-teal-200 bg-teal-400/15",
    glow: "rgba(45,212,191,0.45)",
    title: "Team & Organization Isolation",
    description:
      "Scoped multi-tenant workspaces with role management, anti-self-escalation guards, and high-severity assignment notifications.",
  },
];

export default async function HomePage() {
  const configured = isSupabaseConfigured();
  const auth = configured ? await getAuthContext() : null;

  return (
    <div className="relative min-h-screen text-slate-100">
      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 sm:px-6 lg:px-8">
        <header className="glass glass-rim sticky top-4 z-30 mt-4 flex h-16 items-center justify-between rounded-full py-2 pl-3 pr-2.5">
          <BrandLogo size="sm" showTagline />
          <nav className="flex items-center gap-2">
            {auth ? (
              <Button asChild>
                <Link href="/dashboard">
                  Open Command Center
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost">
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button asChild>
                  <Link href="/signup">
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </>
            )}
          </nav>
        </header>

        <main className="flex-1 py-14 lg:py-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
            <div className="stagger text-center lg:text-left">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-sky-200 backdrop-blur-md">
                <Activity className="h-3.5 w-3.5" />
                Secure Development Lifecycle &amp; Vulnerability Command
              </div>
              <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl">
                Control every vulnerability across your{" "}
                <span className="text-gradient-accent">SDLC</span>
              </h1>
              <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg lg:mx-0">
                PatchPilot brings security analysts and software engineers into a
                single zero-trust platform—combining CVSS triage, organization-isolated
                PostgreSQL RLS, live risk analytics, and tamper-evident audit trails.
              </p>

              <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5 lg:justify-start">
                {auth ? (
                  <Button asChild size="lg">
                    <Link href="/dashboard">
                      Continue as {auth.profile.full_name}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild size="lg">
                      <Link href="/signup">
                        Provision Security Workspace
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button asChild size="lg" variant="secondary">
                      <Link href="/login">Sign In to Existing Org</Link>
                    </Button>
                  </>
                )}
              </div>

              {!configured && (
                <p className="mt-5 rounded-2xl border border-amber-400/20 bg-amber-400/[0.07] px-4 py-2.5 text-xs text-amber-200/90">
                  Note: Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local to enable live auth &amp; database persistence.
                </p>
              )}
            </div>

            <HeroOrb className="animate-fade-up [animation-delay:0.2s]" />
          </div>

          <section className="mt-24">
            <div className="mb-10 text-center">
              <h2 className="text-gradient text-3xl font-semibold tracking-tight">
                Everything your security team needs
              </h2>
              <p className="mt-3 text-sm text-slate-400">
                Designed to feel effortless — from first finding to verified fix.
              </p>
            </div>
            <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((cap) => (
                <TiltCard
                  key={cap.title}
                  glow={cap.glow}
                  className="glass glass-rim overflow-hidden rounded-3xl p-6"
                >
                  <div
                    className={`chip-3d mb-5 flex h-12 w-12 items-center justify-center rounded-2xl ${cap.tone}`}
                  >
                    <cap.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-[15px] font-semibold text-white">
                    {cap.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-slate-400">
                    {cap.description}
                  </p>
                </TiltCard>
              ))}
            </div>
          </section>

          <section className="glass glass-rim relative mt-16 overflow-hidden rounded-[32px] p-7 sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-blue-600/30 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-teal-400/15 blur-3xl"
            />
            <div className="relative flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
              <div className="space-y-3">
                <h2 className="text-gradient text-2xl font-semibold tracking-tight">
                  Built with Defense-in-Depth Architecture
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-slate-400">
                  No hardcoded demo metrics, no client-trusted role headers, and
                  zero exposed service-role keys. Every request is authenticated
                  via Supabase SSR cookies and enforced by PostgreSQL RLS.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {[
                  "Next.js App Router",
                  "Supabase Auth & RLS",
                  "Zod Server Validation",
                  "CSP & Security Headers",
                ].map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-xs text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </main>

        <footer className="flex flex-col items-center justify-between gap-3 border-t border-white/[0.06] py-6 text-xs text-slate-500 sm:flex-row">
          <span>PatchPilot — Software Engineering &amp; Cybersecurity Capstone</span>
          <span>Next.js 16 • TypeScript • Supabase PostgreSQL • Tailwind CSS</span>
        </footer>
      </div>
    </div>
  );
}
