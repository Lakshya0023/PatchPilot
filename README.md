# PatchPilot — Vulnerability Management & Secure Development Lifecycle Platform

**PatchPilot** is a full-stack cybersecurity SaaS application built for managing software projects, triaging vulnerabilities with CVSS v3.1 severity bands, visualizing risk analytics, enforcing least-privilege Role-Based Access Control (RBAC), and maintaining a tamper-evident audit log backed by Supabase PostgreSQL Row Level Security (RLS).

---

## Core Features

- **Authentication & Multi-Tenant Onboarding**: Registration (provisions an isolated organization workspace with the registrant as founding Admin), Login, Logout, PKCE Callback, Password Reset, and Organization Switcher.
- **Role-Based Access Control (RBAC)**:
  - **Admin**: Full access across projects, vulnerabilities, audit logs, and team/role management.
  - **Security Analyst**: Create/update projects, create/update/delete vulnerabilities, view audit logs.
  - **Developer**: View organization projects/vulnerabilities and update remediation `status` and `remediation_notes` only (enforced in API routes and PostgreSQL triggers).
- **Live Security Command Dashboard**: Real-time PostgreSQL KPIs (total projects, total/critical/high/open/resolved vulnerabilities, mean CVSS), Recharts severity distribution & 14-day discovery/resolution velocity charts, recent projects, and recent security activity.
- **Project Management CRUD**: Track applications across environments (`production`, `staging`, `development`, `internal`) and statuses (`active`, `in_review`, `on_hold`, `archived`) with confirmation dialogs for destructive deletions.
- **Vulnerability Management CRUD**: Search and filter by severity, status, and project; inspect detailed findings; classify severity via CVSS v3.1 qualitative bands with optional CVSS vector validation and explicit triage-guidance disclaimers.
- **Risk Analytics**: Dedicated Recharts dashboard displaying severity distribution, workflow funnel, 14-day velocity trends, and per-project stacked risk exposure.
- **Immutable Audit Logs**: Append-only `audit_logs` populated automatically by SQL triggers and allowlisted `SECURITY DEFINER` RPCs; restricted to Admins and Security Analysts.
- **Notifications**: Automatic notifications on vulnerability assignments and High/Critical findings.
- **AI Vulnerability Scanner** (`/scans`, Admins and Security Analysts): point it at a project's GitHub repository and it finds real issues, streaming progress live:
  - **AI code review** of security-relevant source files, with CWE IDs, CVSS v3.1 vectors, affected lines and fix guidance. Runs on **free local AI via [Ollama](https://ollama.com)** on your own machine, on **Groq's free hosted tier** for deployed sites, or on Claude (paid API key) if you prefer.
  - **Dependency CVE scanning** of lockfiles and manifests (npm, yarn, pnpm, pip, Pipenv, Poetry, Cargo, Go modules, Bundler, Composer) against the free [OSV.dev](https://osv.dev) database, with suggested upgrade versions.
  - Findings are de-duplicated across scans and saved as normal vulnerabilities, so they appear in the dashboard, analytics and audit log.
- **Real Data Only**: No demo data is generated. Admins who still have sample projects from older versions can remove them from the dashboard in one click.
- **Minimal Monochrome Design**: Clean black-and-white theme; severity is shown with grayscale badges plus text labels and icons, meeting WCAG AA contrast.

---

## Screenshots (Placeholders)

- `[Screenshot Placeholder — Login & Security Posture Shell]`
- `[Screenshot Placeholder — Security Command Dashboard & Recharts Velocity]`
- `[Screenshot Placeholder — Vulnerability Triage Table & CVSS Inspector]`
- `[Screenshot Placeholder — Team RBAC & Immutable Audit Log]`

---

## Technology Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Radix UI Primitives, Lucide React, Recharts, Sonner
- **Backend & Security**: Next.js Route Handlers, `src/proxy.ts` session guard, Zod v4 server validation, sliding-window rate limiter, HTTP security headers
- **Database & Auth**: Supabase PostgreSQL, Supabase Auth (`@supabase/ssr`), Row Level Security (RLS), PL/pgSQL triggers & `SECURITY DEFINER` RPCs
- **Vulnerability Scanning**: Ollama (local AI, free), Groq API (hosted, free tier) or the Anthropic SDK (Claude, optional), OSV.dev API, GitHub REST API
- **3D**: three.js
- **Testing**: Vitest, Testing Library, Playwright

---

## Architecture Overview

1. **Network Boundary (`src/proxy.ts`)**: Validates authenticated sessions via `supabase.auth.getUser()` and protects `/dashboard`, `/projects`, `/vulnerabilities`, `/scans`, `/analytics`, `/audit-logs`, and `/settings`.
2. **Server Authorization (`src/lib/auth/context.ts`, `src/lib/security/rbac.ts`)**: Resolves active organization and role solely from `organization_members` in PostgreSQL (never from client payloads).
3. **Database Enforcement (`supabase/migrations/`)**: Enforces organization isolation and least-privilege permissions with RLS, anti-self-escalation triggers, developer field-restriction triggers, and append-only audit triggers.

See detailed architecture and UML/ERD/DFD Mermaid diagrams in [`docs/`](./docs/03-system-architecture-and-diagrams.md).

---

## Installation & Local Development

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and supply your public Supabase credentials from **Supabase Dashboard → Project Settings → API**:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Scanner settings (all server-only, all optional):

```env
# Which AI does code review: "ollama" (free, local), "groq" (free hosted tier)
# or "anthropic" (Claude, paid). Default: anthropic if ANTHROPIC_API_KEY is set,
# else groq if GROQ_API_KEY is set, else ollama.
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5-coder:7b

# Groq free tier (https://console.groq.com): use this on a deployed site.
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b

# Only needed for Claude code review (paid, billed per use).
ANTHROPIC_API_KEY=

# Read-only GitHub token: lets you scan private repos and raises the
# GitHub API limit from 60 to 5,000 requests/hour.
GITHUB_TOKEN=
```

> **Security Note**: Never place your Supabase `service_role` key, `ANTHROPIC_API_KEY` or `GITHUB_TOKEN` in frontend code or `NEXT_PUBLIC_*` variables, and never commit `.env.local` to version control.

### 3. Apply Supabase Database Migrations
Open your Supabase **SQL Editor** and run the migrations in order:
1. `supabase/migrations/202612060001_initial_schema.sql`
2. `supabase/migrations/202612060002_rls_and_security.sql`
3. `supabase/migrations/202612070001_fix_grants_and_rls.sql`
4. `supabase/migrations/202612080001_ai_scans.sql` (scan history and AI findings)
5. `supabase/migrations/202612090001_allow_account_and_workspace_deletion.sql` (lets accounts and workspaces be deleted)

### 4. Set Up Free Local AI (for AI code review)
Install [Ollama](https://ollama.com), then download the code model (about 4.7 GB, one time):

```bash
ollama pull qwen2.5-coder:7b
```

Keep Ollama running while you scan. The Scanner page shows whether the AI is ready. Dependency CVE scanning works without any AI.

> Local AI only works when the app runs on your own machine. On a hosted deployment (e.g. Vercel), set `GROQ_API_KEY` (free tier: each scan reviews up to 10 files, and the per-minute and per-day limits are shared by all users), point `OLLAMA_BASE_URL` at a server running Ollama, or use Claude with `ANTHROPIC_API_KEY`. With Groq, selected source files are sent to Groq for analysis.

### 5. Add Your Projects
Sign up (this creates your organization with you as Admin), add your projects with their GitHub repository URLs, then open **Scanner** to run a scan. Findings are saved as vulnerabilities automatically.

### 6. Configure Supabase Auth Redirect URLs
In **Supabase Dashboard → Authentication → URL Configuration**, add:
- `http://localhost:3000/api/auth/callback`
- `https://<your-production-domain>/api/auth/callback`

### 7. Run Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Testing Instructions

```bash
# Type check and ESLint
npm run typecheck
npm run lint

# Unit & API RBAC tests (Vitest)
npm run test:run

# Production build verification
npm run build

# Playwright end-to-end tests
npm run test:e2e
```

---

## Vercel Deployment Instructions

1. Push the repository to GitHub (verify `.env.local` is gitignored).
2. Import the repository into [Vercel](https://vercel.com/new).
3. Add environment variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `NEXT_PUBLIC_SITE_URL` (`https://<your-app>.vercel.app`)
   - Optional, for the scanner: `GROQ_API_KEY` (free hosted AI review), `GITHUB_TOKEN`, and optionally `GROQ_MODEL`, `AI_PROVIDER`, `ANTHROPIC_API_KEY` (see step 2 above)
4. Deploy and update Supabase **Authentication → URL Configuration** with your Vercel callback URL (`https://<your-app>.vercel.app/api/auth/callback`).

---

## Coursework Documentation

Complete Software Engineering documentation resides in `docs/`:
- [`01-project-overview-and-feasibility.md`](./docs/01-project-overview-and-feasibility.md)
- [`02-srs-and-requirements.md`](./docs/02-srs-and-requirements.md)
- [`03-system-architecture-and-diagrams.md`](./docs/03-system-architecture-and-diagrams.md)
- [`04-database-schema-and-security.md`](./docs/04-database-schema-and-security.md)
- [`05-testing-and-deployment.md`](./docs/05-testing-and-deployment.md)
