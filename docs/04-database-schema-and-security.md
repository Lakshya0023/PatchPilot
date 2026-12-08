# Database Schema, Security Controls & Known Limitations

## 16. Database Schema Documentation

PatchPilot defines 7 relational tables in `supabase/migrations/202612060001_initial_schema.sql`, secured by RLS policies, helper functions, triggers, and `SECURITY DEFINER` RPCs in `supabase/migrations/202612060002_rls_and_security.sql`.

### Table Inventory

| Table | Purpose | Primary Key | Key Constraints & Cascades |
| :--- | :--- | :--- | :--- |
| `profiles` | Extends `auth.users` with user identity and active organization pointer | `id (uuid)` FK → `auth.users(id) ON DELETE CASCADE` | `email UNIQUE`, `active_organization_id` validated by trigger `trg_profiles_validate_active_org` |
| `organizations` | Multi-tenant security boundary | `id (uuid)` | `slug UNIQUE`, `name` length 2–100 |
| `organization_members` | Role-Based Access Control junction table | `id (uuid)` | `UNIQUE (organization_id, user_id)`, `role IN ('admin', 'security_analyst', 'developer')` |
| `projects` | Tracked SDLC applications/services | `id (uuid)` | `UNIQUE (organization_id, slug)`, `status` & `environment` check constraints, cascades on org delete |
| `vulnerabilities` | Core security finding records | `id (uuid)` | `cvss_score BETWEEN 0.0 AND 10.0`, `severity` & `status` check constraints, trigger enforces `organization_id = projects.organization_id` |
| `audit_logs` | Immutable security audit trail | `id (uuid)` | `resource_type` check constraint, zero client INSERT/UPDATE/DELETE RLS policies |
| `notifications` | User-targeted alerts for assignments and High/Critical findings | `id (uuid)` | `severity` check constraint, cascades on user or org delete |

### Row Level Security (RLS) Summary

All 7 tables have `ENABLE ROW LEVEL SECURITY`. Non-recursive `SECURITY DEFINER` helper functions (`is_org_member`, `get_org_role`, `has_org_role`, `shares_organization`) prevent RLS self-reference recursion while enforcing strict tenant isolation:

- **`profiles`**: Users can view their own row or fellow members within shared organizations; can update only their own row; trigger prevents switching `active_organization_id` to any non-member org.
- **`organizations`**: Members can `SELECT`; `admin` only can `UPDATE`/`DELETE`.
- **`organization_members`**: Members can `SELECT`; only `admin` can `INSERT`/`UPDATE`/`DELETE` non-self rows; trigger `guard_organization_member_changes` blocks self-role modification and guarantees at least one `admin` remains.
- **`projects`**: Members can `SELECT`; `admin` and `security_analyst` can `INSERT`/`UPDATE`; only `admin` can `DELETE`.
- **`vulnerabilities`**: Members can `SELECT`; `admin` and `security_analyst` can `INSERT`/`UPDATE`/`DELETE`; `developer` can `UPDATE` only `status` and `remediation_notes` (enforced both in API route `PATCH /api/vulnerabilities/[id]` and DB trigger `restrict_developer_vulnerability_update`).
- **`audit_logs`**: Only `admin` and `security_analyst` can `SELECT`; NO client `INSERT`, `UPDATE`, or `DELETE` policies exist. Populated strictly by database triggers and `log_security_event()` RPC.
- **`notifications`**: Users can `SELECT`, `UPDATE` (`is_read`), and `DELETE` only their own notifications within organizations they belong to.

---

## 19. Security Testing Checklist

| Check ID | Security Control | Verification Mechanism | Status |
| :--- | :--- | :--- | :--- |
| **SEC-01** | Unauthenticated route protection | `src/proxy.ts` redirects unauthenticated users away from `/dashboard`, `/projects`, `/vulnerabilities`, `/analytics`, `/audit-logs`, `/settings`; API routes return `401`. | Implemented & Verified |
| **SEC-02** | Server-verified authentication | `resolveAuthContext()` and `updateSession()` call `supabase.auth.getUser()` rather than trusting raw `getSession()` cookies. | Implemented |
| **SEC-03** | Zero client-supplied role trust | Signup trigger ignores `raw_user_meta_data.role`; API routes resolve role exclusively from `organization_members`. | Implemented |
| **SEC-04** | Anti-privilege-escalation guards | `guard_organization_member_changes` + `update_organization_member_role` RPC block self-role changes and last-admin removal. | Implemented |
| **SEC-05** | Developer least-privilege mutation | Developers blocked from editing `cvss_score`, `severity`, `project_id`, etc. in both `PATCH /api/vulnerabilities/[id]` (`403`) and DB trigger. | Implemented & Unit Tested |
| **SEC-06** | Cross-tenant IDOR prevention | `POST/PATCH` check parent `project_id` and `assigned_to` membership inside active org; `enforce_vulnerability_integrity` trigger verifies org match in SQL; RLS blocks cross-org reads/writes. | Implemented |
| **SEC-07** | Immutable audit logging | `audit_logs` has zero client write/delete RLS policies; populated by SQL triggers and allowlisted `log_security_event` RPC; restricted to `admin` & `security_analyst`. | Implemented |
| **SEC-08** | Server-side schema & UUID validation | Zod v4 schemas (`src/lib/validations/*`) and `isValidUuid()` validate all API inputs and route parameters. | Implemented & Unit Tested |
| **SEC-09** | Security HTTP headers | `next.config.ts` sets `CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`, and `poweredByHeader: false`. | Implemented & Verified |
| **SEC-10** | Open-redirect mitigation | `/api/auth/callback` and login `redirectTo` sanitize targets to relative paths beginning with `/` and disallow `//`. | Implemented |
| **SEC-11** | Rate limiting | Sliding-window rate limiter (`src/lib/security/rate-limit.ts`) applied to API mutations, auth audit, member changes, and demo seeding. | Implemented & Unit Tested |
| **SEC-12** | Safe error handling & secret hygiene | `toSafeErrorMessage()` strips database internals; `service_role` key is never used or exposed in browser bundles; `.env*` gitignored. | Implemented & Unit Tested |

---

## 21. Limitations

Honest engineering disclosure of known MVP constraints:

1. **In-Memory Rate Limiting**: `src/lib/security/rate-limit.ts` uses a process-local `Map`. On horizontally scaled serverless platforms (such as multi-region Vercel Edge/Node functions), rate limit counters are per-instance rather than globally shared; production scale requires Redis/Upstash or edge WAF throttling.
2. **CVSS Triage Simplification**: PatchPilot classifies numeric scores (`0.0–10.0`) into CVSS qualitative bands (`Informational`, `Low`, `Medium`, `High`, `Critical`) and validates optional CVSS v3.x vector syntax, but does not execute the full CVSS v3.1 Base/Temporal/Environmental mathematical calculator internally.
3. **Member Onboarding Flow**: Adding a member in `/settings` requires that user to have already registered via `/signup` (creating a `profiles` row); an external email invitation token queue for unregistered users is deferred to future work.
4. **CSP `unsafe-inline` Scripts**: Next.js App Router hydration scripts require `'unsafe-inline'` in the static `next.config.ts` CSP header unless dynamic per-request nonces are injected in `src/proxy.ts`.
5. **No Automated Live RLS Integration Harness Without Active Supabase Instance**: While SQL RLS policies and unit/E2E tests are implemented, executing live PostgreSQL RLS isolation assertions requires connecting an active Supabase project via `.env.local` and running the migrations.
