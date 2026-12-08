# System Architecture & Software Design Diagrams

## 10. System Architecture

PatchPilot implements a three-tier serverless web architecture:
1. **Presentation & Client Interaction Layer**: Next.js 16 App Router Server Components + React 19 Client Components styled with Tailwind CSS v4, Radix UI primitives, and Recharts.
2. **Application & Security Boundary Layer**: Next.js `src/proxy.ts` session validator, API Route Handlers (`src/app/api/*`), Zod input validators, sliding-window rate limiter, and server-side RBAC resolvers (`src/lib/auth/context.ts`).
3. **Persistence & Database Enforcement Layer**: Supabase Auth (JWT/PKCE sessions) and PostgreSQL with Row Level Security (RLS), anti-escalation triggers, and append-only audit triggers.

```mermaid
flowchart TD
  Browser["Browser Client (React 19 + Recharts + Tailwind)"] -->|HTTPS + HttpOnly Auth Cookies| Proxy["Next.js 16 Proxy (src/proxy.ts)"]
  Proxy -->|Session Refresh & Route Guard| AppRouter["Next.js App Router (SSR Pages & API Routes)"]
  AppRouter -->|Zod Validation + Rate Limit + RBAC| SupabaseClient["@supabase/ssr Server Client (Anon/Publishable Key)"]
  SupabaseClient -->|JWT Authenticated SQL/RPC| SupaAuth["Supabase Auth"]
  SupabaseClient -->|RLS Enforced Queries| Postgres["Supabase PostgreSQL"]
  Postgres -->|AFTER INSERT/UPDATE/DELETE Triggers| AuditLogs["Immutable audit_logs & notifications"]
```

---

## 11. Use Case Diagram

```mermaid
flowchart LR
  Admin["Admin"]
  Analyst["Security Analyst"]
  Dev["Developer"]

  UC1["Register / Sign In / Reset Password"]
  UC2["Manage Organization Members & Roles"]
  UC3["Create & Edit Projects"]
  UC4["Delete Projects"]
  UC5["Log, Edit & Delete Vulnerabilities"]
  UC6["Update Remediation Status & Notes"]
  UC7["View Dashboard & Risk Analytics"]
  UC8["Inspect Security Audit Logs"]

  Admin --> UC1
  Admin --> UC2
  Admin --> UC3
  Admin --> UC4
  Admin --> UC5
  Admin --> UC7
  Admin --> UC8

  Analyst --> UC1
  Analyst --> UC3
  Analyst --> UC5
  Analyst --> UC7
  Analyst --> UC8

  Dev --> UC1
  Dev --> UC6
  Dev --> UC7
```

---

## 12. Data Flow Diagrams (DFD Level 0 and Level 1)

### DFD Level 0 (Context Diagram)

```mermaid
flowchart LR
  User["Authenticated User (Admin / Analyst / Developer)"] -->|Credentials, Project & Finding Inputs| System["PatchPilot Platform"]
  System -->|Dashboards, Analytics, Alerts & Audit Views| User
  System <-->|Auth JWT & RLS-Scoped Queries| Supabase["Supabase Auth & PostgreSQL"]
```

### DFD Level 1 (Core Processing Flows)

```mermaid
flowchart TD
  User["User Request"] --> P1["1.0 Auth & Session Verification"]
  P1 -->|Verified User + Org Role| P2["2.0 Project & Vulnerability Management"]
  P1 -->|Verified Admin| P3["3.0 Organization & Role Governance"]
  P2 -->|Validated Mutations| DB1["PostgreSQL: projects / vulnerabilities"]
  P3 -->|RPC Role Updates| DB2["PostgreSQL: organization_members"]
  DB1 -->|DB Triggers| DB3["PostgreSQL: audit_logs & notifications"]
  DB2 -->|DB Triggers| DB3
  DB1 -->|Org-Scoped Aggregates| P4["4.0 Dashboard & Risk Analytics Engine"]
  DB3 -->|Admin/Analyst Read| P5["5.0 Audit Trail Viewer"]
  P4 --> User
  P5 --> User
```

---

## 13. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
  PROFILES ||--o{ ORGANIZATION_MEMBERS : belongs_to
  ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : has
  ORGANIZATIONS ||--o{ PROJECTS : owns
  ORGANIZATIONS ||--o{ VULNERABILITIES : isolates
  ORGANIZATIONS ||--o{ AUDIT_LOGS : records
  ORGANIZATIONS ||--o{ NOTIFICATIONS : scopes
  PROJECTS ||--o{ VULNERABILITIES : contains
  PROFILES ||--o{ PROJECTS : owns_or_creates
  PROFILES ||--o{ VULNERABILITIES : assigned_or_reported
  PROFILES ||--o{ AUDIT_LOGS : acts_as
  PROFILES ||--o{ NOTIFICATIONS : receives

  PROFILES {
    uuid id PK
    text email UK
    text full_name
    uuid active_organization_id FK
  }
  ORGANIZATIONS {
    uuid id PK
    text name
    text slug UK
    uuid created_by FK
  }
  ORGANIZATION_MEMBERS {
    uuid id PK
    uuid organization_id FK
    uuid user_id FK
    text role
  }
  PROJECTS {
    uuid id PK
    uuid organization_id FK
    text name
    text slug
    text status
    text environment
    uuid owner_id FK
  }
  VULNERABILITIES {
    uuid id PK
    uuid organization_id FK
    uuid project_id FK
    text title
    text severity
    numeric cvss_score
    text status
    text affected_component
    uuid assigned_to FK
  }
  AUDIT_LOGS {
    uuid id PK
    uuid organization_id FK
    uuid actor_id FK
    text action
    text resource_type
    jsonb metadata
  }
  NOTIFICATIONS {
    uuid id PK
    uuid organization_id FK
    uuid user_id FK
    text title
    text severity
    boolean is_read
  }
```

---

## 14. UML Class Diagram (Domain & Security Layer)

```mermaid
classDiagram
  class AuthContext {
    +userId: string
    +email: string
    +activeOrganization: Organization
    +role: AppRole
    +memberships: UserOrganizationMembership[]
  }
  class RbacPolicy {
    +canCreateProject(role) boolean
    +canDeleteProject(role) boolean
    +canCreateVulnerability(role) boolean
    +canEditFullVulnerability(role) boolean
    +canViewAuditLogs(role) boolean
    +canManageMembers(role) boolean
  }
  class CvssClassifier {
    +classifyCvssSeverity(score) VulnerabilitySeverity
    +isCvssScoreAlignedWithSeverity(score, severity) boolean
    +isValidCvssVector(vector) boolean
  }
  class RateLimiter {
    +checkRateLimit(key, config) RateLimitResult
    +getRateLimitHeaders(result) Record
  }
  class Project {
    +id: string
    +organization_id: string
    +name: string
    +status: ProjectStatus
    +environment: ProjectEnvironment
  }
  class Vulnerability {
    +id: string
    +project_id: string
    +title: string
    +severity: VulnerabilitySeverity
    +cvss_score: number
    +status: VulnerabilityStatus
    +affected_component: string
  }

  AuthContext --> RbacPolicy : enforces
  Project "1" *-- "0..*" Vulnerability : tracks
  Vulnerability --> CvssClassifier : classifies
```

---

## 15. Sequence Diagrams

### Authentication & Protected Route Access

```mermaid
sequenceDiagram
  actor User
  participant Browser
  participant Proxy as Next.js Proxy
  participant Auth as Supabase Auth
  participant DB as PostgreSQL

  User->>Browser: Submit Login Credentials
  Browser->>Auth: signInWithPassword(email, password)
  Auth-->>Browser: Set Session Cookies (PKCE/JWT)
  Browser->>Proxy: GET /dashboard
  Proxy->>Auth: getUser() (Server JWT Verification)
  Auth-->>Proxy: Authenticated User
  Proxy->>DB: Resolve profile & organization_members role
  DB-->>Proxy: AuthContext (Admin / Analyst / Developer)
  Proxy-->>Browser: Render Org-Isolated Dashboard
```

### Vulnerability Creation & Immutable Audit Trigger

```mermaid
sequenceDiagram
  actor Analyst
  participant UI as VulnerabilitiesView
  participant API as POST /api/vulnerabilities
  participant DB as PostgreSQL + RLS
  participant Trigger as Audit & Notify Triggers

  Analyst->>UI: Submit Vulnerability Form (CVSS + Component)
  UI->>API: POST JSON Payload
  API->>API: RateLimit + Zod Validate + RBAC Check
  API->>DB: INSERT INTO vulnerabilities
  DB->>DB: RLS Policy Check (has_org_role admin/analyst)
  DB->>Trigger: AFTER INSERT Trigger
  Trigger->>DB: INSERT INTO audit_logs (vulnerability.created)
  Trigger->>DB: INSERT INTO notifications (if assigned or High/Crit)
  DB-->>API: 201 Created
  API-->>UI: Refresh Table & Toast Confirmation
```
