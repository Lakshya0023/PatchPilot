# Software Requirements Specification (SRS)

## 5. Purpose and Overview

This Software Requirements Specification defines the functional capabilities, access boundaries, and non-functional quality attributes implemented in **PatchPilot**.

---

## 6. Functional Requirements

| ID | Module | Requirement Description | Implementation Reference |
| :--- | :--- | :--- | :--- |
| **FR-1** | Authentication | Users can register (provisioning a profile and isolated starter workspace), sign in, sign out, and complete password reset flows via Supabase Auth. | `src/app/login/`, `src/app/signup/`, `src/app/reset-password/`, `src/app/api/auth/callback/route.ts` |
| **FR-2** | Route & Session Protection | Unauthenticated requests to `/dashboard`, `/projects`, `/vulnerabilities`, `/analytics`, `/audit-logs`, and `/settings` redirect to `/login`; authenticated session cookies are validated via `supabase.auth.getUser()`. | `src/proxy.ts`, `src/lib/supabase/proxy.ts`, `src/lib/auth/context.ts` |
| **FR-3** | Dashboard Telemetry | Main dashboard computes Total Projects, Total Vulnerabilities, Critical count, High count, Open backlog, Resolved count, Mean CVSS, velocity trends, recent projects, and recent activity from live PostgreSQL queries. | `src/lib/data/dashboard.ts`, `src/app/(app)/dashboard/page.tsx` |
| **FR-4** | Project Management | Admins and Security Analysts can create and update projects; Admins can delete projects; all org members can search and filter projects. | `src/app/api/projects/`, `src/components/projects/projects-view.tsx` |
| **FR-5** | Vulnerability Management | Admins and Analysts can create, edit, and delete findings with CVSS score, optional CVSS vector, CWE ID, severity, component, and assignee; Developers can update remediation status and notes only. | `src/app/api/vulnerabilities/`, `src/components/vulnerabilities/vulnerabilities-view.tsx` |
| **FR-6** | Risk Analytics | Dedicated analytics view renders severity distribution, open vs. resolved counts, status breakdown, 14-day discovery/resolution trends, and per-project stacked risk charts using Recharts. | `src/app/(app)/analytics/page.tsx`, `src/components/analytics/analytics-charts.tsx` |
| **FR-7** | Audit Logging | Database triggers and allowlisted RPCs log auth, project, vulnerability, organization, and member events to `audit_logs`; only Admins and Analysts can view logs; edits and deletions are blocked. | `supabase/migrations/202612060002_rls_and_security.sql`, `src/app/(app)/audit-logs/page.tsx` |
| **FR-8** | User & Role Management | Admins can view members, add registered users by email, update non-self member roles (`admin`, `security_analyst`, `developer`), and remove non-self members while preserving at least one Admin. | `src/app/api/organizations/members/route.ts`, `src/components/settings/team-settings-view.tsx` |
| **FR-9** | Notifications & Seeding | High/Critical findings and assignments generate `notifications` records; Admins can optionally seed a demonstration dataset into an empty organization. | `src/app/api/notifications/route.ts`, `src/app/api/seed/route.ts` |

---

## 7. Non-Functional Requirements

| Category | Requirement | Implementation Detail |
| :--- | :--- | :--- |
| **NFR-1: Security & Tenant Isolation** | Zero cross-organization data leakage; no client-trusted role assertions; no exposed `service_role` key. | RLS enabled on all 7 tables; server derives roles from `organization_members` via `auth.uid()`; triggers block self-role escalation and developer field tampering. |
| **NFR-2: Input Validation** | All API payloads and dynamic route UUIDs validated server-side before database interaction. | Zod v4 schemas (`src/lib/validations/*`) and `isValidUuid()` guards on `[id]` routes. |
| **NFR-3: HTTP Hardening & Rate Limiting** | Browser defenses and abuse throttling on mutating and auth-audit endpoints. | CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `HSTS`, `poweredByHeader: false` in `next.config.ts`; sliding-window rate limiter in `src/lib/security/rate-limit.ts`. |
| **NFR-4: Usability & Responsiveness** | Accessible dark-mode UI across desktop and mobile viewports with skeletons, empty states, toasts, and confirmation dialogs. | Tailwind CSS v4, Radix UI accessible primitives, Sonner toasts, `loading.tsx` skeletons, `ConfirmDialog`. |
| **NFR-5: Maintainability & Testability** | Clean separation between UI, validation, security helpers, and database access. | Modular `src/lib/` layers verified with TypeScript strict mode, ESLint, Vitest unit tests, and Playwright E2E checks. |
