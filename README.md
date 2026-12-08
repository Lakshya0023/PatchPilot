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
- **Testing**: Vitest, Testing Library, Playwright

---

## Architecture Overview

1. **Network Boundary (`src/proxy.ts`)**: Validates authenticated sessions via `supabase.auth.getUser()` and protects `/dashboard`, `/projects`, `/vulnerabilities`, `/analytics`, `/audit-logs`, and `/settings`.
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

> **Security Note**: Never place your Supabase `service_role` key in frontend code, `NEXT_PUBLIC_*` variables, or commit `.env.local` to version control.

### 3. Apply Supabase Database Migrations
Open your Supabase **SQL Editor** and run the migrations in order:
1. `supabase/migrations/202612060001_initial_schema.sql`
2. `supabase/migrations/202612060002_rls_and_security.sql`

*(Optional)* To populate realistic sample data:
- Sign up your first account in the app and click **Load Demo Dataset** on the dashboard, **or**
- Run `supabase/seed.sql` in the Supabase SQL Editor after signing up.

### 4. Configure Supabase Auth Redirect URLs
In **Supabase Dashboard → Authentication → URL Configuration**, add:
- `http://localhost:3000/api/auth/callback`
- `https://<your-production-domain>/api/auth/callback`

### 5. Run Locally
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
4. Deploy and update Supabase **Authentication → URL Configuration** with your Vercel callback URL (`https://<your-app>.vercel.app/api/auth/callback`).

---

## Coursework Documentation

Complete Software Engineering documentation resides in `docs/`:
- [`01-project-overview-and-feasibility.md`](./docs/01-project-overview-and-feasibility.md)
- [`02-srs-and-requirements.md`](./docs/02-srs-and-requirements.md)
- [`03-system-architecture-and-diagrams.md`](./docs/03-system-architecture-and-diagrams.md)
- [`04-database-schema-and-security.md`](./docs/04-database-schema-and-security.md)
- [`05-testing-and-deployment.md`](./docs/05-testing-and-deployment.md)
