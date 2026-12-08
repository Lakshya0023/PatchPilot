# Test Plan, Test Cases, Deployment & Conclusion

## 17. Test Plan

PatchPilot employs a multi-layered verification strategy:
1. **Static Verification**: TypeScript strict type checking (`npm run typecheck`) and Next.js ESLint (`npm run lint`).
2. **Unit & Security Control Tests (Vitest)**: Tests covering CVSS severity classification and vector validation, RBAC permission matrices, Zod schema rejection of malformed/malicious inputs, sliding-window rate limiting, safe error sanitization, and API route handler authorization/401/403/400 enforcement with mocked Supabase boundaries.
3. **End-to-End Browser Verification (Playwright)**: Automated browser tests validating landing page rendering, security HTTP headers (`X-Frame-Options`, `X-Content-Type-Options`, `CSP`), unauthenticated redirect guards across `/dashboard`, `/projects`, `/vulnerabilities`, `/analytics`, `/audit-logs`, `/settings`, and login/signup form validation flows.

---

## 18. Test Cases

| Case ID | Category | Scenario & Expected Outcome | Suite |
| :--- | :--- | :--- | :--- |
| **TC-01** | CVSS Classification | Scores `0.0`, `3.9`, `6.9`, `8.9`, `9.0`, `10.0` map to `informational`, `low`, `medium`, `high`, `critical`; out-of-range throws `RangeError`. | `tests/unit/cvss.test.ts` |
| **TC-02** | CVSS Vector Validation | Valid CVSS v3.1 vectors pass; malformed vectors fail Zod vulnerability validation. | `tests/unit/cvss.test.ts` |
| **TC-03** | RBAC Matrix | `admin` holds full privileges; `security_analyst` cannot delete projects or manage members; `developer` can only remediate vulnerabilities and cannot view audit logs. | `tests/unit/rbac.test.ts` |
| **TC-04** | Input & URL Validation | `createProjectSchema` rejects `javascript:` repository URLs; `signupSchema` enforces password complexity (`>=10` chars, upper, lower, digit). | `tests/unit/validations.test.ts` |
| **TC-05** | Rate Limiter | Allows requests within window, rejects overflow with `allowed: false` and `retryAfterSeconds > 0`, and resets after window expires. | `tests/unit/rate-limit.test.ts` |
| **TC-06** | Error Sanitization | `toSafeErrorMessage` translates RLS/Postgres/auth messages into safe strings without exposing table names or stack traces. | `tests/unit/errors.test.ts` |
| **TC-07** | API Route Security (401/403/400) | `POST /api/projects` returns `401` unauthenticated, `403` for Developer, `400` on invalid payload; `PATCH /api/vulnerabilities/[id]` returns `403` if Developer attempts to modify `cvss_score` or `severity`. | `tests/unit/api-rbac.test.ts` |
| **TC-08** | Dashboard Aggregation | `computeDashboardMetrics` accurately aggregates totals, severity counts, open/resolved counts, mean CVSS, and per-project risk overview. | `tests/unit/dashboard-metrics.test.ts` |
| **TC-09** | Unauthenticated Route Guards (E2E) | Navigating to `/dashboard`, `/projects`, `/vulnerabilities`, `/analytics`, `/audit-logs`, `/settings` without a session redirects to `/login`. | `tests/e2e/security-and-auth.spec.ts` |
| **TC-10** | Security Headers & Health (E2E) | Responses include `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy`, and omit `X-Powered-By`; `/api/health` returns `200`. | `tests/e2e/security-and-auth.spec.ts` |
| **TC-11** | Auth Forms & Validation (E2E) | `/login`, `/signup`, and `/reset-password` render cleanly on desktop and mobile and validate inputs safely. | `tests/e2e/security-and-auth.spec.ts` |
| **TC-12** | UI Component & Form Validation (Unit) | `<KpiGrid>` displays live metric aggregates accurately; `<LoginForm>` surfaces setup guidance when unconfigured and validates email/password inputs client-side. | `tests/unit/ui-components.test.tsx` |

---

## 20. Deployment Documentation (Supabase + Vercel)

### Step 1: Provision Supabase Project & Apply Migrations
1. Create a new project in [Supabase](https://supabase.com/dashboard).
2. Open **SQL Editor** in your Supabase Dashboard.
3. Execute `supabase/migrations/202612060001_initial_schema.sql`.
4. Execute `supabase/migrations/202612060002_rls_and_security.sql`.
5. *(Optional)* After registering your first user, execute `supabase/seed.sql` in SQL Editor or click **Load Demo Dataset** inside the PatchPilot Dashboard.

### Step 2: Configure Supabase Authentication Redirect URLs
In Supabase Dashboard → **Authentication → URL Configuration**:
- **Site URL**: `https://<your-vercel-domain>.vercel.app`
- **Additional Redirect URLs**:
  - `http://localhost:3000/api/auth/callback`
  - `https://<your-vercel-domain>.vercel.app/api/auth/callback`

### Step 3: Configure Environment Variables on Vercel
Import your GitHub repository into [Vercel](https://vercel.com/new) and configure the following environment variables (never add a `service_role` key to client-exposed variables):
- `NEXT_PUBLIC_SUPABASE_URL` — from Supabase Project Settings → API (`Project URL`)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`) — from Supabase Project Settings → API (`Publishable` / `anon public` key)
- `NEXT_PUBLIC_SITE_URL` — `https://<your-vercel-domain>.vercel.app`

### Step 4: Deploy & Verify
1. Trigger Vercel production deployment (`next build`).
2. Visit `/api/health` and confirm `supabaseConfigured: true`.
3. Register the founding Admin account on `/signup`, verify email (if email confirmation is enabled), and test Project & Vulnerability CRUD.

---

## 22. Future Enhancements

1. **Automated Scanner Ingestion**: SARIF / CycloneDX SBOM upload and GitHub Actions CI webhook ingestion.
2. **Distributed Rate Limiting**: Replace in-memory rate limiting with Upstash Redis for multi-region serverless consistency.
3. **Full CVSS v3.1/v4.0 Calculator**: Interactive metric selector computing Base, Temporal, and Environmental vector scores client- and server-side.
4. **Email Token Invitations**: Invite unregistered team members via signed invitation links rather than requiring prior signup.
5. **PDF / CSV Compliance Exports**: Scheduled executive risk posture reports and auditor export bundles.

---

## 23. Conclusion

PatchPilot demonstrates how modern Next.js App Router architecture and PostgreSQL Row Level Security combine to create a cohesive, defense-in-depth Secure Development Lifecycle platform. By pairing strict server-side input validation and RBAC checks with database-enforced tenant isolation, anti-privilege-escalation triggers, and tamper-evident audit logging, the application delivers a practical, demonstrable cybersecurity MVP ready for university assessment and production deployment.
