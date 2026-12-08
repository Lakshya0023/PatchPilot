import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  FolderGit2,
  Lock,
  Radar,
  ScanSearch,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Users,
  Workflow,
} from "lucide-react";
import { getAuthContext } from "@/lib/auth/context";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { SecurityScene } from "@/components/three/security-scene";
import { TiltCard } from "@/components/ui/tilt-card";

export const dynamic = "force-dynamic";

const CAPABILITIES = [
  {
    icon: ShieldAlert,
    glow: "rgba(232,213,176,0.4)",
    title: "Vulnerability Lifecycle & CVSS Triage",
    description:
      "Track Critical through Informational findings with CVSS v3.1 scoring bands, CWE classification, component attribution, and remediation notes.",
  },
  {
    icon: FolderGit2,
    glow: "rgba(232,213,176,0.4)",
    title: "SDLC Project Posture",
    description:
      "Monitor production, staging, and internal applications with live open/resolved risk counts and assigned engineering owners.",
  },
  {
    icon: BarChart3,
    glow: "rgba(232,213,176,0.4)",
    title: "Live Database Risk Analytics",
    description:
      "Visualize severity distributions, discovery vs. resolution velocity, and project-level risk concentration directly from PostgreSQL.",
  },
  {
    icon: Lock,
    glow: "rgba(232,213,176,0.4)",
    title: "Tenant-Isolated RLS & RBAC",
    description:
      "Admin, Security Analyst, and Developer permissions enforced both in Next.js server handlers and Supabase PostgreSQL Row Level Security.",
  },
  {
    icon: ScrollText,
    glow: "rgba(232,213,176,0.4)",
    title: "Immutable Security Audit Trail",
    description:
      "Database triggers capture every project, finding, authentication, and membership event in an append-only audit log.",
  },
  {
    icon: Users,
    glow: "rgba(232,213,176,0.4)",
    title: "Team & Organization Isolation",
    description:
      "Scoped multi-tenant workspaces with role management, anti-self-escalation guards, and high-severity assignment notifications.",
  },
];

const STEPS = [
  {
    n: "01",
    icon: ScanSearch,
    title: "Detect",
    body: "Log findings against every project and environment — CWE, affected component, CVSS vector and owner captured in one place.",
  },
  {
    n: "02",
    icon: Radar,
    title: "Triage",
    body: "CVSS v3.1 severity bands, live risk analytics and high-severity alerts surface what matters first, so nothing critical waits.",
  },
  {
    n: "03",
    icon: ShieldCheck,
    title: "Remediate",
    body: "Developers update status and remediation notes; every change lands in an append-only audit trail until the fix is verified.",
  },
];

const NAV_LINKS = [
  { href: "#platform", label: "Platform" },
  { href: "#how", label: "How it works" },
  { href: "#security", label: "Security" },
];

export default async function HomePage() {
  const configured = isSupabaseConfigured();
  const auth = configured ? await getAuthContext() : null;
  const firstName = auth?.profile.full_name.split(" ")[0];
  const primaryHref = auth ? "/dashboard" : "/signup";
  const primaryLabel = auth
    ? `Continue as ${firstName ?? "you"}`
    : "Provision your security workspace";

  return (
    <div className="relative text-stone-100">
      {/* ================================================================ */}
      {/* HERO — full-screen 3D scene                                      */}
      {/* ================================================================ */}
      <section className="relative min-h-[100svh] overflow-hidden">
        <SecurityScene variant="hero" className="absolute inset-0" />
        {/* vignettes keep text legible over the scene */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_45%,transparent_45%,rgba(7,6,6,0.7)_100%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#0a0908] via-[#0a0908]/70 to-transparent" />

        {/* segmented glass navigation */}
        <header className="relative z-20 px-4 pt-5">
          <div className="glass glass-rim relative mx-auto flex h-14 w-fit max-w-full items-stretch overflow-hidden rounded-2xl">
            <Link
              href="/"
              className="flex items-center border-r border-white/[0.08] px-4 transition-colors hover:bg-white/[0.04]"
            >
              <BrandLogo size="sm" />
            </Link>
            <nav className="hidden items-center gap-1 px-4 md:flex">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="rounded-full px-3.5 py-1.5 text-[13px] text-stone-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="flex items-center gap-1.5 border-l border-white/[0.08] px-2.5">
              {auth ? (
                <Button asChild size="sm">
                  <Link href="/dashboard">
                    Open dashboard
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button asChild size="sm" variant="ghost">
                    <Link href="/login">Sign in</Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link href="/signup">Get started</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </header>

        <div className="relative z-10 mx-auto flex min-h-[calc(100svh-4.75rem)] max-w-[1440px] flex-col justify-between gap-10 px-5 pb-8 pt-10 sm:px-8 lg:flex-row lg:items-center lg:pb-28 lg:pt-0">
          {/* headline */}
          <div className="animate-fade-up lg:max-w-[36rem]">
            <p className="mb-6 inline-flex items-center gap-2.5 text-[11px] font-medium uppercase tracking-[0.24em] text-champagne-200">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-champagne-300 shadow-[0_0_10px_rgba(246,231,200,0.9)]" />
              Vulnerability intelligence
            </p>
            <h1 className="font-display text-[3.4rem] leading-[0.92] sm:text-7xl lg:text-[5.6rem]">
              <span className="text-gradient">Find every flaw</span>
              <br />
              <em className="text-gradient-accent pr-2">before they do.</em>
            </h1>
          </div>

          {/* editorial call to action */}
          <div className="animate-fade-up flex items-start gap-5 [animation-delay:0.25s] lg:max-w-[26rem]">
            <SpinBadge />
            <div className="flex-1">
              <p className="text-[15px] leading-relaxed text-stone-300">
                Track, triage and patch vulnerabilities across every project.
                CVSS-guided severity, tenant-isolated data and an immutable
                audit trail — your team stays in control.
              </p>
              <Link
                href={primaryHref}
                className="group mt-7 flex items-center justify-between gap-4 border-b border-champagne-200/30 pb-3 text-[15px] text-white transition-colors hover:border-champagne-200"
              >
                {primaryLabel}
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1.5" />
              </Link>
              {!auth && (
                <Link
                  href="/login"
                  className="mt-3 inline-block text-[13px] text-stone-400 transition-colors hover:text-champagne-200"
                >
                  Already have a workspace? Sign in
                </Link>
              )}
              {!configured && (
                <p className="mt-5 rounded-2xl border border-amber-400/20 bg-amber-400/[0.07] px-4 py-2.5 text-xs text-amber-200/90">
                  Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local to enable live auth &amp; database persistence.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* bottom tagline */}
        <div className="absolute inset-x-0 bottom-7 z-10 hidden flex-col items-center gap-3 px-6 text-center lg:flex">
          <Sparkle />
          <p className="max-w-3xl text-[12px] uppercase leading-relaxed tracking-[0.24em] text-stone-300">
            Detect. Triage. Remediate. — Every finding tracked from discovery to
            verified fix.
          </p>
          <a
            href="#platform"
            aria-label="Scroll to platform overview"
            className="mt-1 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-stone-400 transition-colors hover:border-champagne-200/50 hover:text-champagne-200"
          >
            <ArrowDown className="h-4 w-4 animate-bounce" />
          </a>
        </div>
      </section>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* ================================================================ */}
        {/* PLATFORM                                                         */}
        {/* ================================================================ */}
        <section id="platform" className="scroll-mt-10 pt-24">
          <div className="mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <h2 className="font-display max-w-2xl text-5xl leading-[1.02] sm:text-6xl">
              <span className="text-gradient">Everything your security team needs,</span>{" "}
              <em className="text-gradient-accent">in one calm place.</em>
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-stone-400">
              Purpose-built for security analysts and the engineers who ship
              the fixes — fast to scan, impossible to lose track of.
            </p>
          </div>
          <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap, i) => (
              <TiltCard
                key={cap.title}
                glow={cap.glow}
                className="glass glass-rim group overflow-hidden rounded-3xl p-7"
              >
                <div className="mb-8 flex items-start justify-between">
                  <div className="chip-3d flex h-12 w-12 items-center justify-center rounded-2xl text-champagne-200">
                    <cap.icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-2xl text-stone-600 transition-colors group-hover:text-champagne-300">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="text-[16px] font-semibold text-white">
                  {cap.title}
                </h3>
                <p className="mt-2.5 text-[13px] leading-relaxed text-stone-400">
                  {cap.description}
                </p>
              </TiltCard>
            ))}
          </div>
        </section>

        {/* ================================================================ */}
        {/* HOW IT WORKS                                                     */}
        {/* ================================================================ */}
        <section id="how" className="scroll-mt-10 pt-32">
          <div className="mb-14 text-center">
            <p className="mb-4 inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.24em] text-champagne-200">
              <Workflow className="h-3.5 w-3.5" />
              How it works
            </p>
            <h2 className="font-display text-5xl leading-[1.02] sm:text-6xl">
              <span className="text-gradient">From discovery</span>{" "}
              <em className="text-gradient-accent">to verified fix.</em>
            </h2>
          </div>
          <div className="relative grid grid-cols-1 gap-5 md:grid-cols-3">
            {/* connecting light line */}
            <div className="pointer-events-none absolute left-[16%] right-[16%] top-[3.25rem] hidden h-px bg-gradient-to-r from-transparent via-champagne-200/40 to-transparent md:block" />
            {STEPS.map((step) => (
              <div
                key={step.n}
                className="glass glass-rim relative rounded-3xl p-7 text-center transition-transform duration-500 ease-[cubic-bezier(0.22,1.2,0.36,1)] hover:-translate-y-1.5"
              >
                <div className="chip-3d mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#0a0908] text-champagne-200">
                  <step.icon className="h-6 w-6" />
                </div>
                <p className="font-display mt-5 text-lg text-champagne-300">
                  {step.n}
                </p>
                <h3 className="font-display mt-1 text-3xl text-white">
                  {step.title}
                </h3>
                <p className="mx-auto mt-3 max-w-xs text-[13px] leading-relaxed text-stone-400">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ================================================================ */}
        {/* SECURITY / ARCHITECTURE                                          */}
        {/* ================================================================ */}
        <section
          id="security"
          className="glass glass-rim relative mt-32 scroll-mt-10 overflow-hidden rounded-[32px] p-8 sm:p-12"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-champagne-300/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-stone-500/15 blur-3xl"
          />
          <div className="relative flex flex-col items-start justify-between gap-10 md:flex-row md:items-center">
            <div className="max-w-xl space-y-4">
              <h2 className="font-display text-4xl leading-[1.05] sm:text-5xl">
                <span className="text-gradient">Built with</span>{" "}
                <em className="text-gradient-accent">defense in depth.</em>
              </h2>
              <p className="text-sm leading-relaxed text-stone-400">
                No hardcoded demo metrics, no client-trusted role headers, and
                zero exposed service-role keys. Every request is authenticated
                via Supabase SSR cookies and enforced by PostgreSQL RLS.
              </p>
              <Link
                href={primaryHref}
                className="group inline-flex items-center gap-2 border-b border-champagne-200/30 pb-1 text-sm text-white transition-colors hover:border-champagne-200"
              >
                {auth ? "Go to your dashboard" : "Create a workspace"}
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>
            <div className="flex max-w-md flex-wrap gap-2.5">
              {[
                "Next.js App Router",
                "Supabase Auth & RLS",
                "Zod Server Validation",
                "CSP & Security Headers",
                "Append-only Audit Log",
                "Least-privilege RBAC",
              ].map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs text-stone-200 shadow-[inset_0_1px_0_rgba(255,248,235,0.1)]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-champagne-300" />
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </section>

        <footer className="mt-24 flex flex-col items-center justify-between gap-3 border-t border-white/[0.06] py-8 text-xs text-stone-500 sm:flex-row">
          <BrandLogo size="sm" />
          <span>PatchPilot — Software Engineering &amp; Cybersecurity Capstone</span>
          <span>Next.js 16 • TypeScript • Supabase • three.js</span>
        </footer>
      </div>
    </div>
  );
}

/** Rotating text badge — "DETECT · TRIAGE · PATCH · VERIFY" around a shield. */
function SpinBadge() {
  return (
    <div className="relative hidden h-28 w-28 shrink-0 sm:block" aria-hidden="true">
      <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full animate-spin-slow">
        <defs>
          <path
            id="spin-badge-circle"
            d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0"
          />
        </defs>
        <circle cx="60" cy="60" r="58" fill="none" stroke="rgba(246,231,200,0.35)" strokeWidth="0.8" />
        <text fill="rgba(245,241,234,0.75)" fontSize="9.2" letterSpacing="3.1">
          <textPath href="#spin-badge-circle">
            DETECT · TRIAGE · PATCH · VERIFY ·
          </textPath>
        </text>
      </svg>
      <div className="chip-3d absolute inset-[34%] flex items-center justify-center rounded-full text-champagne-200">
        <ShieldAlert className="h-4 w-4" />
      </div>
    </div>
  );
}

/** Four-point sparkle glyph. */
function Sparkle() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 text-champagne-100" fill="currentColor" aria-hidden="true">
      <path d="M12 0c.6 6.6 5.4 11.4 12 12-6.6.6-11.4 5.4-12 12-.6-6.6-5.4-11.4-12-12C6.6 11.4 11.4 6.6 12 0Z" />
    </svg>
  );
}
