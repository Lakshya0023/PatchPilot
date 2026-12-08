import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  FolderGit2,
  ListOrdered,
  Lock,
  Radar,
  ScanSearch,
  ScrollText,
  Workflow,
  Wrench,
} from "lucide-react";
import { getAuthContext } from "@/lib/auth/context";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { canRunScans } from "@/lib/security/rbac";
import { BrandLogo } from "@/components/layout/brand-logo";
import { HomeLink } from "@/components/layout/home-link";
import { Button } from "@/components/ui/button";
import { SecurityScene } from "@/components/three/security-scene";
import { TiltCard } from "@/components/ui/tilt-card";

export const dynamic = "force-dynamic";

const CAPABILITIES = [
  {
    icon: Radar,
    title: "Automatic security scans",
    description:
      "Link a project on GitHub and PatchPilot scans it for you. AI reads your code for weak spots. We also check the outside code your project uses against a public list of known problems.",
  },
  {
    icon: ListOrdered,
    title: "Know what to fix first",
    description:
      "We rate every problem from low to critical, so you know what to fix first. Each one explains what's wrong and how to fix it. You get an alert when something serious comes up.",
  },
  {
    icon: FolderGit2,
    title: "Every project at a glance",
    description:
      "See all your apps in one list, whether they're live, in testing or internal. Check how many problems are open, how many are fixed, and who is responsible.",
  },
  {
    icon: BarChart3,
    title: "Clear charts, real numbers",
    description:
      "Charts show how many problems you have, how serious they are, and how fast your team is fixing them. Every number comes from your own data.",
  },
  {
    icon: ScrollText,
    title: "A record you can trust",
    description:
      "Every action is recorded and can't be changed later, so you always know who did what.",
  },
  {
    icon: Lock,
    title: "Private and under control",
    description:
      "Your data is kept completely separate from every other company's. Each person gets only the access they need: Admin, Security Analyst or Developer.",
  },
];

const PLATFORM_TECH = [
  "Severity uses CVSS v3.1 scores; findings are classified by CWE type.",
  "AI code review runs on a local model through Ollama (free) or on Claude.",
  "Dependency checks look up known CVEs in the OSV.dev database for npm, PyPI, Cargo, Go, RubyGems and Packagist lockfiles.",
  "Access is enforced by role checks in every API route and by Supabase PostgreSQL Row Level Security.",
  "The audit log is append-only and written by database triggers.",
];

const STEPS = [
  {
    icon: FolderGit2,
    title: "Connect your project",
    body: "Add your project and link its code on GitHub. You can also paste in a piece of code.",
  },
  {
    icon: ScanSearch,
    title: "We scan it",
    body: "We look through your code, and the outside code it uses, for security weaknesses (also called vulnerabilities).",
  },
  {
    icon: ListOrdered,
    title: "We show what's most urgent",
    body: "Every problem gets a rating from low to critical, a plain explanation and a suggested fix. The most serious ones go to the top.",
  },
  {
    icon: Wrench,
    title: "You fix it",
    body: "Your team fixes the problem and marks it as fixed. Every step is recorded, and you can scan again any time.",
  },
];

const SECURITY_POINTS = [
  "Sign-in checked every time",
  "Data kept separate",
  "Every input checked",
  "Browser protections on",
  "Tamper-proof activity log",
  "Only the access you need",
];

const SECURITY_TECH = [
  "Next.js App Router",
  "Supabase SSR cookie sessions",
  "Supabase Auth & Row Level Security",
  "Zod server validation",
  "CSP & security headers",
  "Append-only audit log",
  "Least-privilege RBAC",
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
  // Signed-out visitors need an account before they can scan; developers
  // can't run scans, so they go to their dashboard instead.
  const scanHref = !auth ? "/signup" : canRunScans(auth.role) ? "/scans" : "/dashboard";

  return (
    <div className="relative text-ink">
      {/* ================================================================ */}
      {/* HERO                                                             */}
      {/* ================================================================ */}
      <section className="relative flex flex-col md:min-h-[100svh]">
        {/* segmented navigation */}
        <header className="relative z-30 px-4 pt-5">
          <div className="glass glass-rim relative mx-auto flex h-14 w-fit max-w-full items-stretch overflow-hidden rounded-2xl">
            <HomeLink className="rounded-none border-r border-line px-4 transition-colors hover:bg-hover">
              <BrandLogo size="sm" />
            </HomeLink>
            <nav className="hidden items-center gap-1 px-4 md:flex" aria-label="Homepage sections">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="rounded-full px-3.5 py-1.5 text-[13px] text-ink transition-colors hover:bg-hover hover:text-ink"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="flex items-center gap-1.5 border-l border-line px-2.5">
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

        <div className="relative z-10 mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 items-center gap-6 px-5 pb-6 pt-10 sm:px-8 md:grid-cols-[45fr_55fr] md:gap-4 md:pt-4 lg:px-12">
          {/* message */}
          <div className="animate-fade-up">
            <p className="mb-5 inline-flex items-center gap-2.5 text-[11px] font-medium uppercase tracking-[0.24em] text-ink">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink" />
              Vulnerability intelligence
            </p>
            <h1 className="font-display text-[3.2rem] leading-[0.95] sm:text-[4rem] lg:text-[4.75rem]">
              <span className="text-gradient">Find every flaw</span>
              <br />
              <em className="text-gradient-accent pr-2">before they do.</em>
            </h1>
            <p className="mt-6 max-w-[34rem] text-[16px] leading-relaxed text-ink">
              PatchPilot checks your software for security weaknesses and tells
              you which ones to fix first. Your whole team can see every problem,
              who is fixing it, and when it was fixed.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href={scanHref}>
                  Start a scan
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <a href="#how">See how it works</a>
              </Button>
            </div>
            {auth ? (
              <Link href="/dashboard" className="link-accent mt-5 inline-block text-[13px] font-medium">
                Continue as {firstName ?? "you"}
              </Link>
            ) : (
              <p className="mt-5 text-[13px] text-muted">
                Already have an account?{" "}
                <Link href="/login" className="link-accent font-medium">
                  Sign in
                </Link>
              </p>
            )}
            {!configured && (
              <p className="mt-5 max-w-[34rem] rounded-2xl border border-ink bg-hover px-4 py-2.5 text-xs text-ink">
                Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local to enable live auth &amp; database persistence.
              </p>
            )}
          </div>

          {/* 3D scene */}
          <SecurityScene
            variant="hero"
            className="h-[300px] w-full sm:h-[380px] md:h-[min(70svh,640px)]"
          />
        </div>

        {/* bottom tagline */}
        <div className="relative z-10 mx-auto flex max-w-[720px] flex-col items-center gap-3 px-6 pb-8 text-center">
          <Sparkle />
          <p className="text-[13px] uppercase leading-relaxed tracking-[0.12em] text-ink">
            Find it. Sort it. Fix it. Every problem is tracked from the moment
            it&apos;s found until it&apos;s fixed.
          </p>
          <a
            href="#platform"
            aria-label="Scroll to platform overview"
            className="mt-1 hidden h-9 w-9 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-ink hover:text-ink md:flex"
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
              <span className="text-gradient">Your security work,</span>{" "}
              <em className="text-gradient-accent">in one place.</em>
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              Made for security teams and the developers who fix the problems.
              Nothing gets lost.
            </p>
          </div>
          <div className="stagger grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap, i) => (
              <TiltCard
                key={cap.title}
                className="glass glass-rim group overflow-hidden rounded-3xl p-7"
              >
                <div className="mb-8 flex items-start justify-between">
                  <div className="chip-3d flex h-12 w-12 items-center justify-center rounded-2xl text-ink">
                    <cap.icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-2xl text-muted transition-colors group-hover:text-ink">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="text-[16px] font-semibold text-ink">{cap.title}</h3>
                <p className="mt-2.5 text-[13px] leading-relaxed text-muted">
                  {cap.description}
                </p>
              </TiltCard>
            ))}
          </div>
          <TechnicalDetails className="mt-6">
            <ul className="list-disc space-y-1.5 pl-5">
              {PLATFORM_TECH.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </TechnicalDetails>
        </section>

        {/* ================================================================ */}
        {/* HOW IT WORKS                                                     */}
        {/* ================================================================ */}
        <section id="how" className="scroll-mt-10 pt-32">
          <div className="mb-14 text-center">
            <p className="mb-4 inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.24em] text-ink">
              <Workflow className="h-3.5 w-3.5" />
              How it works
            </p>
            <h2 className="font-display text-5xl leading-[1.02] sm:text-6xl">
              <span className="text-gradient">From problem</span>{" "}
              <em className="text-gradient-accent">to fix.</em>
            </h2>
          </div>
          <div className="relative">
            {/* connecting line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-[12%] right-[12%] top-[3.25rem] hidden h-px bg-line lg:block"
            />
            <ol className="relative grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, i) => (
                <li
                  key={step.title}
                  className="glass glass-rim relative rounded-3xl p-7 text-center transition-transform duration-500 ease-[cubic-bezier(0.22,1.2,0.36,1)] hover:-translate-y-1.5"
                >
                  <div className="chip-3d mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-canvas text-ink">
                    <step.icon className="h-6 w-6" />
                  </div>
                  <p className="font-display mt-5 text-lg text-ink">{i + 1}</p>
                  <h3 className="font-display mt-1 text-[1.7rem] leading-tight text-ink">
                    {step.title}
                  </h3>
                  <p className="mx-auto mt-3 max-w-xs text-[13px] leading-relaxed text-muted">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ================================================================ */}
        {/* SECURITY                                                         */}
        {/* ================================================================ */}
        <section
          id="security"
          className="glass glass-rim relative mt-32 scroll-mt-10 overflow-hidden rounded-[32px] p-8 sm:p-12"
        >
          <div className="relative flex flex-col items-start justify-between gap-10 md:flex-row md:items-center">
            <div className="max-w-xl space-y-4">
              <h2 className="font-display text-4xl leading-[1.05] sm:text-5xl">
                <span className="text-gradient">Built to keep</span>{" "}
                <em className="text-gradient-accent">your data safe.</em>
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                We check who you are on every request. The database itself
                blocks anyone from seeing another company&apos;s data, so a
                mistake in the app can&apos;t expose it. Secret keys never reach
                your browser, and every number you see is real.
              </p>
              <Link
                href={auth ? "/dashboard" : "/signup"}
                className="group inline-flex items-center gap-2 border-b border-ink pb-1 text-sm text-ink transition-colors hover:border-ink"
              >
                {auth ? "Go to your dashboard" : "Create a workspace"}
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>
            <ul className="flex max-w-md flex-wrap gap-2.5">
              {SECURITY_POINTS.map((point) => (
                <li
                  key={point}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-hover px-3.5 py-1.5 text-xs text-ink"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-ink" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <TechnicalDetails className="relative mt-8">
            <p>{SECURITY_TECH.join(" · ")}</p>
          </TechnicalDetails>
        </section>

        <footer className="mt-24 flex flex-col items-center justify-between gap-3 border-t border-line py-8 text-xs text-muted sm:flex-row">
          <HomeLink>
            <BrandLogo size="sm" />
          </HomeLink>
          <span>PatchPilot — Software Engineering &amp; Cybersecurity Capstone</span>
          <span>Next.js 16 • TypeScript • Supabase • three.js</span>
        </footer>
      </div>
    </div>
  );
}

/** Collapsed "Technical details" box for developers. */
function TechnicalDetails({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <details className={`group text-[13px] text-muted ${className ?? ""}`}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md font-medium text-ink [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="h-4 w-4 transition-transform duration-200 group-open:rotate-90"
          aria-hidden="true"
        />
        Technical details
      </summary>
      <div className="mt-3 max-w-3xl leading-relaxed">{children}</div>
    </details>
  );
}

/** Four-point sparkle glyph. */
function Sparkle() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 text-ink" fill="currentColor" aria-hidden="true">
      <path d="M12 0c.6 6.6 5.4 11.4 12 12-6.6.6-11.4 5.4-12 12-.6-6.6-5.4-11.4-12-12C6.6 11.4 11.4 6.6 12 0Z" />
    </svg>
  );
}
