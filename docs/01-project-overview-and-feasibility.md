# PatchPilot — Project Overview, Scope, Feasibility & Agile SDLC

## 1. Problem Statement

Modern software engineering teams ship code continuously across APIs, web portals, and internal services, yet vulnerability tracking often fragments across spreadsheets, ad-hoc issue trackers, and scanner exports. This fragmentation creates three recurring operational and security failures:

1. **Lack of Single Source of Truth**: Security findings lack consistent linkage to owning projects, affected components, CVSS severity bands, and remediation guidance.
2. **Weak Access Isolation**: Generic project tools rarely enforce strict organization-level data boundaries or fine-grained role separation between Security Analysts, Admins, and Developers at the database layer.
3. **Missing Audit Accountability**: Without tamper-evident logging of vulnerability triage, project changes, and role updates, teams struggle to verify who altered risk posture or resolved critical flaws.

PatchPilot addresses these gaps with a focused, database-backed Vulnerability Management and Secure Development Lifecycle (SDLC) platform.

---

## 2. Project Abstract

**PatchPilot** is a full-stack cybersecurity web application built with Next.js (App Router), TypeScript, Tailwind CSS, Recharts, and Supabase (PostgreSQL, Auth, and Row Level Security). Designed around zero-trust server and database principles, PatchPilot enables multi-tenant organizations to manage software projects, register and triage security vulnerabilities with CVSS v3.x qualitative scoring guidance, visualize live risk analytics, manage least-privilege RBAC roles (`Admin`, `Security Analyst`, `Developer`), and inspect an append-only audit log generated via PostgreSQL triggers.

---

## 3. Objectives

1. **Authenticate and Isolate Tenants**: Implement Supabase Auth registration, login, logout, password reset, and organization-level PostgreSQL Row Level Security (RLS) isolation.
2. **Enforce Least-Privilege RBAC**: Separate capabilities across `Admin`, `Security Analyst`, and `Developer` roles at both Next.js server boundaries and PostgreSQL RLS/trigger layers without trusting client-supplied role claims.
3. **Centralize SDLC Project & Vulnerability Tracking**: Deliver full CRUD workflows for projects and vulnerabilities with search, multi-criteria filtering, and CVSS-guided severity classification.
4. **Provide Live Risk Analytics & Auditability**: Render Recharts dashboards computed directly from PostgreSQL records and capture immutable audit entries for security-sensitive actions.
5. **Ensure Verification & Deployability**: Validate core logic and workflows via Vitest unit tests and Playwright end-to-end tests, alongside production-ready Vercel and Supabase deployment documentation.

---

## 4. Scope

### In Scope (Implemented MVP)
- Email/password authentication (signup with automatic starter workspace provisioning, login, logout, PKCE callback, password reset).
- Multi-organization workspace switching and new organization creation.
- Role-based access control (`Admin`, `Security Analyst`, `Developer`) enforced in `src/lib/security/rbac.ts`, API Route Handlers, and PostgreSQL RLS + triggers.
- Project CRUD (`active`, `in_review`, `on_hold`, `archived`, environment tagging, owner assignment).
- Vulnerability CRUD with CVSS v3.1 qualitative severity classification (`0.0` Informational through `9.0–10.0` Critical), CWE IDs, CVSS vector validation, affected components, assignees, remediation notes, and multi-filter search.
- Live Dashboard KPIs and Recharts risk analytics (severity distribution, open vs. resolved backlog, 14-day discovery vs. resolution velocity, project risk matrix).
- Append-only audit logging (`audit_logs`) via PostgreSQL triggers and `SECURITY DEFINER` RPCs.
- Automatic assignment and high/critical finding notifications (`notifications`).
- Admin member invitation (for registered users), role updates, and member removal.

### Out of Scope (Explicitly Deferred)
- Automated external SAST/DAST/SCA webhook ingestion parsers (GitHub Dependabot / SARIF upload).
- Multi-region distributed Redis rate limiting (current implementation uses single-instance sliding-window rate limiting).
- SAML/SCIM enterprise SSO and hardware MFA enrollment UI.
- Email/Slack outbound webhook integrations beyond Supabase Auth transactional emails.

---

## 8. Feasibility Study

| Dimension | Assessment | Justification |
| :--- | :--- | :--- |
| **Technical Feasibility** | High | Next.js 16 App Router, TypeScript, Tailwind CSS v4, Recharts, and `@supabase/ssr` provide mature, strongly typed primitives for SSR auth, server validation, and PostgreSQL RLS. |
| **Operational Feasibility** | High | Role-aligned workflows mirror real-world AppSec operations: Analysts triage findings, Developers update remediation notes/status, and Admins govern org membership. |
| **Economic Feasibility** | High | Entire stack runs on open-source tooling and free/hobby tiers of GitHub, Vercel, and Supabase with zero licensing cost. |
| **Schedule Feasibility** | High | Prioritized P0 → P1 → P2 MVP scope enables a working, security-hardened vertical slice within a focused 6–8 hour engineering budget. |

---

## 9. SDLC Model — Agile

PatchPilot followed an **iterative Agile** delivery model organized into three prioritized increments to protect core security guarantees within a 6–8 hour timebox:

```mermaid
flowchart LR
  P0["Increment 1 (P0): Next.js Scaffold, Schema, RLS, Auth & CRUD"] --> P1["Increment 2 (P1): Analytics, Audit Logs, Role Management & Tests"]
  P1 --> P2["Increment 3 (P2): Notifications, Polish, Security Hardening & Docs"]
```

- **Priority 0 (Core Foundation)**: Next.js App Router scaffold, PostgreSQL 7-table relational schema, RLS isolation, Supabase SSR auth + `src/proxy.ts`, Project CRUD, Vulnerability CRUD.
- **Priority 1 (Visibility & Governance)**: Recharts risk analytics, immutable SQL audit triggers, Admin member/role management, Vitest & Playwright suites.
- **Priority 2 (Operational Polish)**: Vulnerability assignment notifications, loading skeletons, confirmation dialogs, CVSS guidance notices, coursework artifacts.
