<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0a0a0a,60:1f1f1f,100:dc2626&height=260&section=header&text=PatchPilot&fontSize=86&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=Find%20every%20flaw%20before%20they%20do.&descAlignY=60&descSize=22" alt="PatchPilot banner" width="100%"/>

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=20&duration=2600&pause=900&color=DC2626&center=true&vCenter=true&width=900&lines=Scan+a+GitHub+repo+with+AI+code+review;Match+every+dependency+against+OSV.dev;Rank+findings+by+CVSS+v3.1+severity;Track+every+fix+in+a+tamper-evident+audit+log;Locked+down+by+Postgres+Row+Level+Security" alt="What PatchPilot does"/>

<br/>

**An AI-powered vulnerability management platform. Point it at a GitHub repository and it reviews your code, checks your dependencies for known CVEs, ranks every finding by severity, and lets your whole team track each fix. Access is controlled per role, and every action is written to an audit log.**

<br/>

<a href="https://patch-pilot-two.vercel.app"><img src="https://img.shields.io/badge/▶_Live_demo-patch--pilot--two.vercel.app-DC2626?style=for-the-badge" alt="Live demo"/></a>

<br/><br/>

[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_+_Auth-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Three.js](https://img.shields.io/badge/Three.js-3D-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://patch-pilot-two.vercel.app)

<br/>

[![AI review](https://img.shields.io/badge/AI_review-Groq_·_Ollama_·_Claude-DC2626?style=flat-square)](#-the-ai-scanner)
[![CVE data](https://img.shields.io/badge/CVE_data-OSV.dev-DC2626?style=flat-square)](#-the-ai-scanner)
[![Severity](https://img.shields.io/badge/Severity-CVSS_v3.1-111111?style=flat-square)](#-security-model)
[![Access](https://img.shields.io/badge/Access-RBAC_+_RLS-111111?style=flat-square)](#-security-model)
[![Unit tests](https://img.shields.io/badge/Unit_tests-70_passing-16A34A?style=flat-square&logo=vitest&logoColor=white)](#-testing)
[![E2E](https://img.shields.io/badge/E2E-Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white)](#-testing)
[![Accessibility](https://img.shields.io/badge/Contrast-WCAG_AA-111111?style=flat-square)](#-design)

<br/>

<a href="#-overview">Overview</a> &nbsp;·&nbsp;
<a href="#-screenshots">Screenshots</a> &nbsp;·&nbsp;
<a href="#-features">Features</a> &nbsp;·&nbsp;
<a href="#-the-ai-scanner">AI scanner</a> &nbsp;·&nbsp;
<a href="#-architecture">Architecture</a> &nbsp;·&nbsp;
<a href="#-security-model">Security</a> &nbsp;·&nbsp;
<a href="#-quick-start">Quick start</a> &nbsp;·&nbsp;
<a href="#-api-reference">API</a> &nbsp;·&nbsp;
<a href="#-roadmap">Roadmap</a>

<br/><br/>

<a href="https://patch-pilot-two.vercel.app"><img src="docs/screenshots/home-hero.png" alt="PatchPilot homepage: 'Find every flaw before they do.' with a 3D security scan scene" width="100%"/></a>

</div>

<br/>

## ✦ At a glance

<div align="center">

| 🤖 **3** | 📦 **10** | 🛡️ **3** | 🗄️ **8** | 🔌 **26** | ✅ **70** |
|:---:|:---:|:---:|:---:|:---:|:---:|
| AI providers | Package ecosystems checked for CVEs | Roles with least privilege | Tables, all with RLS | API route handlers | Unit tests passing |

</div>

<br/>

## ✦ Overview

Most teams find out about a security hole too late: after it is shipped, in a spreadsheet nobody updates, or in a scanner report nobody owns. **PatchPilot puts finding, ranking and fixing in one place.**

<div align="center">

| 🔗 Connect | 🔍 Scan | 📊 Rank | 🛠️ Fix | 🧾 Prove |
|:---:|:---:|:---:|:---:|:---:|
| Link a project to its GitHub repo | AI reviews the code; OSV.dev checks every dependency | Each finding gets a CVSS v3.1 score and severity | Developers update status and notes as they fix | Every change lands in an append-only audit log |

</div>

```mermaid
flowchart LR
    R(["📁 GitHub repo<br/>or pasted code"]) --> F["🗂️ Pick security-relevant<br/>files and lockfiles"]
    F --> AI["🤖 AI code review<br/>CWE · CVSS · fix"]
    F --> OSV["📦 OSV.dev lookup<br/>known CVEs"]
    AI --> D["🧬 De-duplicate<br/>by fingerprint"]
    OSV --> D
    D --> V[("🗄️ Vulnerabilities<br/>Postgres + RLS")]
    V --> UI(["📈 Dashboard · Analytics<br/>Triage · Audit log"])

    classDef src fill:#f5f5f5,stroke:#111,color:#111
    classDef work fill:#111,stroke:#111,color:#fff
    classDef out fill:#dc2626,stroke:#7f1d1d,color:#fff,stroke-width:2px
    class R,F src
    class AI,OSV,D,V work
    class UI out
```

<br/>

## ✦ Screenshots

<div align="center">

<table>
  <tr>
    <td width="66%"><img src="docs/screenshots/sign-in.png" alt="Sign-in page with the 3D scene and security highlights"/></td>
    <td width="34%" rowspan="2"><img src="docs/screenshots/home-mobile.png" alt="Homepage on a phone"/></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/how-it-works.png" alt="How it works: connect, scan, rank, fix"/></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/platform.png" alt="Platform section with six capability cards"/></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/security.png" alt="Security section of the homepage"/></td>
  </tr>
</table>

<sub>Captured from the live site. <a href="https://patch-pilot-two.vercel.app/signup">Create a free workspace</a> to see the dashboard, scanner and analytics.</sub>

</div>

<br/>

## ✦ Features

<div align="center">

| 🔍 Find | 📊 Understand | 🛡️ Control |
|:---|:---|:---|
| AI code review of a GitHub repo or a pasted snippet | Live dashboard: open, critical and high counts, mean CVSS | Three roles: Admin, Security Analyst, Developer |
| Dependency CVE scan via OSV.dev with upgrade versions | Severity distribution and 14-day found-vs-fixed charts | Row Level Security isolates every workspace |
| Scan progress streams live, step by step | Workflow funnel and per-project risk on the Analytics page | Database triggers block privilege escalation |
| Findings de-duplicated across repeat scans | Search and filter by severity, status and project | Append-only audit log written by SQL triggers |
| Findings carry CWE ID, CVSS vector, file and line | CVSS v3.1 vector validation and severity bands | Rate limits per user, backed by the database |
| Manual findings for pen tests and bug reports | Notifications for assignments and High/Critical issues | Strict security headers and CSP on every page |

</div>

<details>
<summary><b>Everything else that's in the box</b></summary>
<br/>

- **Workspaces (multi-tenant):** sign-up creates your own workspace with you as Admin. Switch between workspaces from the sidebar.
- **Team management:** Admins add members by email, change roles and remove people. A workspace can never lose its last Admin while other members remain.
- **Projects:** track apps across `production`, `staging`, `development` and `internal`, with statuses `active`, `in_review`, `on_hold` and `archived`.
- **Vulnerability workflow:** `open` → `in_progress` → `in_review` → `resolved`, plus `accepted_risk` and `false_positive`.
- **Email sign-up with confirmation:** accounts are confirmed by email, with password reset through a PKCE callback.
- **Account and workspace deletion:** deleting a user cleans up the workspaces only they belonged to.
- **Real data only:** nothing is faked. Older demo projects can be removed in one click.

</details>

<br/>

## ✦ The AI scanner

The Scanner page (Admins and Security Analysts) runs two checks in parallel and streams progress as newline-delimited JSON.

```mermaid
sequenceDiagram
    autonumber
    actor U as Analyst
    participant API as POST /api/scans
    participant DB as Supabase (RLS)
    participant GH as GitHub API
    participant AI as AI provider
    participant OSV as OSV.dev

    U->>API: Scan project (repo or snippet)
    API->>DB: Check role and quota (8 per 10 min, 1 at a time)
    API->>GH: Fetch tree at latest commit
    API-->>U: progress: files selected
    par Code review
        API->>AI: Batches of security-relevant files
        AI-->>API: Findings (CWE, CVSS vector, lines, fix)
    and Dependency check
        API->>OSV: Packages from lockfiles and manifests
        OSV-->>API: Matching advisories + fixed versions
    end
    API->>DB: Upsert by fingerprint, save scan record
    DB-->>DB: Triggers write audit log + notifications
    API-->>U: done: N findings (M new)
```

<div align="center">

| AI provider | Cost | Best for | How to turn it on |
|:---|:---|:---|:---|
| **Groq** (`openai/gpt-oss-120b`) | Free tier | Deployed sites | `GROQ_API_KEY` |
| **Ollama** (`qwen2.5-coder:7b`) | Free, runs locally | Local development, full privacy | Install Ollama, `ollama pull qwen2.5-coder:7b` |
| **Claude** (Anthropic) | Paid per use | Largest scans (up to 120 files) | `ANTHROPIC_API_KEY` |

</div>

- **Dependency ecosystems:** npm, yarn, pnpm, pip, Pipenv, Poetry, Cargo, Go modules, Bundler and Composer.
- **Picking the provider:** set `AI_PROVIDER`, or let PatchPilot choose. It uses Claude if a key is set, then Groq, then Ollama.
- **Structured output:** Groq uses a strict JSON schema, so every finding comes back in the same shape.
- **Rate limits:** if Groq says to slow down, PatchPilot waits and retries. If the limit is still hit, it keeps the batches it already finished instead of failing the whole scan.
- **Works without AI:** dependency scanning needs no AI at all.

> [!NOTE]
> With Groq or Claude, the selected source files are sent to that provider for analysis. With Ollama, nothing leaves your machine.

<br/>

## ✦ Architecture

```mermaid
flowchart TB
    subgraph Browser["🌐 Browser"]
        P["Next.js pages<br/>React 19 · Tailwind v4 · Recharts · three.js"]
    end

    subgraph Edge["🚪 Network boundary"]
        PX["src/proxy.ts<br/>session check on every protected route"]
    end

    subgraph Server["⚙️ Next.js route handlers"]
        H["Zod validation · rate limiting<br/>role checks from the database"]
        S["Scanner<br/>GitHub · AI review · OSV.dev"]
    end

    subgraph Supabase["🗄️ Supabase"]
        A["Auth (PKCE, email confirmation)"]
        DB[("Postgres<br/>RLS · triggers · SECURITY DEFINER RPCs")]
    end

    P --> PX --> H
    H --> S
    H --> DB
    S --> DB
    P <--> A
    S -.-> X1["GitHub REST API"]
    S -.-> X2["Groq / Ollama / Claude"]
    S -.-> X3["OSV.dev"]

    classDef red fill:#dc2626,stroke:#7f1d1d,color:#fff
    class DB red
```

<div align="center">

| Layer | Technology | Responsibility |
|:---|:---|:---|
| 🎨 **UI** | Next.js 16.5 App Router, React 19, Tailwind CSS v4, Radix UI, Lucide, Sonner | Pages, forms, dialogs, toasts |
| 📈 **Charts and 3D** | Recharts, three.js | Analytics charts, lazy-loaded hero scene |
| 🚪 **Boundary** | `src/proxy.ts` + `@supabase/ssr` | Refreshes sessions, guards protected routes |
| ⚙️ **API** | Route handlers, Zod v4 | Validation, RBAC, rate limiting, safe error messages |
| 🤖 **Scanner** | GitHub REST, Groq / Ollama / Anthropic SDK, OSV.dev | Code review and dependency CVE matching |
| 🗄️ **Data** | Supabase Postgres, PL/pgSQL | RLS, triggers, audit log, notifications |
| ☁️ **Hosting** | Vercel | Deploys `main` on every push, 300 s scan budget |

</div>

<details>
<summary><b>Data model (ER diagram)</b></summary>
<br/>

```mermaid
erDiagram
    PROFILES ||--o{ ORGANIZATION_MEMBERS : "belongs to"
    ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : has
    ORGANIZATIONS ||--o{ PROJECTS : owns
    ORGANIZATIONS ||--o{ AUDIT_LOGS : records
    ORGANIZATIONS ||--o{ NOTIFICATIONS : sends
    PROJECTS ||--o{ VULNERABILITIES : has
    PROJECTS ||--o{ SCANS : "scanned by"
    SCANS ||--o{ VULNERABILITIES : finds
    PROFILES ||--o{ NOTIFICATIONS : receives

    PROFILES {
        uuid id PK
        text email
        text full_name
        uuid active_organization_id FK
    }
    ORGANIZATIONS {
        uuid id PK
        text name
        text slug
    }
    ORGANIZATION_MEMBERS {
        uuid organization_id FK
        uuid user_id FK
        text role "admin | security_analyst | developer"
    }
    PROJECTS {
        uuid id PK
        text name
        text environment
        text status
        text repository_url
    }
    VULNERABILITIES {
        uuid id PK
        text severity
        numeric cvss_score
        text cvss_vector
        text cwe_id
        text status
        text source "manual | ai_code_review | dependency_scan"
        text fingerprint
        uuid scan_id FK
    }
    SCANS {
        uuid id PK
        text mode "repository | snippet"
        text status
        text commit_sha
        int findings_new
        text ai_model
    }
    AUDIT_LOGS {
        uuid id PK
        text action
        text resource_type
        jsonb metadata
    }
    NOTIFICATIONS {
        uuid id PK
        text title
        text severity
        bool is_read
    }
```

</details>

<br/>

## ✦ Security model

PatchPilot is built on **defense in depth**. Each layer assumes the one before it could fail.

<div align="center">

| # | Layer | What it stops |
|:---:|:---|:---|
| 1 | **Proxy session guard** | Signed-out users reaching any app page |
| 2 | **Server-side roles** | Roles come only from `organization_members` in Postgres, never from the request |
| 3 | **Zod validation** | Malformed or oversized input before it reaches the database |
| 4 | **Row Level Security** | One workspace reading or writing another workspace's data |
| 5 | **Guard triggers** | Self-promotion to Admin, removing the last Admin, Developers editing fields they shouldn't |
| 6 | **Append-only audit log** | Changing or deleting history. Rows are written by triggers and allowlisted RPCs only |
| 7 | **Rate limits** | Brute force and scan abuse. Checked in memory and against the `scans` table |
| 8 | **HTTP headers** | Clickjacking, MIME sniffing and injected scripts (CSP, HSTS, `X-Frame-Options: DENY`) |

</div>

### Who can do what

<div align="center">

| Action | Admin | Security Analyst | Developer |
|:---|:---:|:---:|:---:|
| View projects and vulnerabilities | ✅ | ✅ | ✅ |
| Update status and remediation notes | ✅ | ✅ | ✅ |
| Create and edit projects | ✅ | ✅ | ❌ |
| Create, edit and delete vulnerabilities | ✅ | ✅ | ❌ |
| Run AI scans | ✅ | ✅ | ❌ |
| View the audit log | ✅ | ✅ | ❌ |
| Delete projects | ✅ | ❌ | ❌ |
| Manage team members and roles | ✅ | ❌ | ❌ |

</div>

### Severity bands (CVSS v3.1)

<div align="center">

| Score | 0.0 | 0.1 – 3.9 | 4.0 – 6.9 | 7.0 – 8.9 | 9.0 – 10.0 |
|:---|:---:|:---:|:---:|:---:|:---:|
| **Severity** | Informational | Low | Medium | High | 🔴 **Critical** |

</div>

<br/>

## ✦ Quick start

**Prerequisites:** Node.js 20.9+, a free [Supabase](https://supabase.com) project and, optionally, [Ollama](https://ollama.com) or a free [Groq](https://console.groq.com) key.

```bash
# 1. Clone and install
git clone https://github.com/Lakshya0023/PatchPilot.git
cd PatchPilot
npm install

# 2. Add your environment variables
cp .env.example .env.local

# 3. (Optional) Free local AI for code review, about 4.7 GB, one time
ollama pull qwen2.5-coder:7b

# 4. Start the app
npm run dev        # → http://localhost:3000
```

### Environment variables

<details open>
<summary><b>Required (from Supabase → Project Settings → API)</b></summary>

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

</details>

<details>
<summary><b>Scanner (all optional, server-only)</b></summary>

```env
# "ollama" (free, local), "groq" (free hosted tier) or "anthropic" (Claude, paid).
# Default: anthropic if ANTHROPIC_API_KEY is set, else groq if GROQ_API_KEY is set, else ollama.
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5-coder:7b

# Groq free tier: use this on a deployed site.
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b

# Claude code review (paid, billed per use).
ANTHROPIC_API_KEY=

# Read-only GitHub token: scan private repos and raise the GitHub API
# limit from 60 to 5,000 requests per hour.
GITHUB_TOKEN=
```

</details>

> [!WARNING]
> Never put the Supabase `service_role` key, `GROQ_API_KEY`, `ANTHROPIC_API_KEY` or `GITHUB_TOKEN` in a `NEXT_PUBLIC_*` variable or in frontend code. `.env.local` is gitignored; keep it that way.

### Database setup

In the Supabase **SQL Editor**, run the migrations in order:

| # | Migration | What it adds |
|:---:|:---|:---|
| 1 | [`202612060001_initial_schema.sql`](supabase/migrations/202612060001_initial_schema.sql) | Tables, constraints, indexes, sign-up trigger |
| 2 | [`202612060002_rls_and_security.sql`](supabase/migrations/202612060002_rls_and_security.sql) | RLS policies, guard triggers, audit triggers, RPCs |
| 3 | [`202612070001_fix_grants_and_rls.sql`](supabase/migrations/202612070001_fix_grants_and_rls.sql) | Grant and policy fixes |
| 4 | [`202612080001_ai_scans.sql`](supabase/migrations/202612080001_ai_scans.sql) | `scans` table, finding source and fingerprints |
| 5 | [`202612090001_allow_account_and_workspace_deletion.sql`](supabase/migrations/202612090001_allow_account_and_workspace_deletion.sql) | Safe account and workspace deletion |

Then go to **Authentication → URL Configuration** and add `http://localhost:3000/api/auth/callback` (and your production URL) as redirect URLs.

### Your first scan

1. **Sign up.** This creates your workspace, with you as Admin.
2. **Add a project** with its GitHub repository URL.
3. **Open Scanner**, pick the project and press **Start scan**.
4. **Review the findings** on the Vulnerabilities page, assign them and track the fixes.

<br/>

## ✦ Deploy to Vercel

1. Import the repository at [vercel.com/new](https://vercel.com/new).
2. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SITE_URL` (`https://<your-app>.vercel.app`).
3. For AI review on the hosted site, add `GROQ_API_KEY`. Ollama only works on your own machine.
4. In Supabase, set the **Site URL** to your Vercel URL and add `https://<your-app>.vercel.app/api/auth/callback` as a redirect URL.
5. For reliable confirmation emails, add custom SMTP under **Authentication → Emails**. Supabase's built-in sender is limited to a few emails an hour.

Every push to `main` redeploys automatically.

<br/>

## ✦ API reference

All endpoints need a signed-in session, except the health check and the auth callback. Roles are checked on the server for every call.

| Method | Endpoint | Who | Purpose |
|:---|:---|:---|:---|
| `GET` | `/api/health` | Anyone | Health check |
| `GET` | `/api/auth/callback` | Anyone | Finish email confirmation or password reset (PKCE) |
| `POST` | `/api/auth/audit` | Signed in | Record sign-in, sign-out and password-reset events |
| `GET` `POST` | `/api/projects` | All · Admin, Analyst | List or create projects |
| `GET` `PATCH` `DELETE` | `/api/projects/:id` | All · Admin, Analyst · Admin | Read, update or delete a project |
| `GET` `POST` | `/api/vulnerabilities` | All · Admin, Analyst | List (with filters) or create findings |
| `GET` `PATCH` `DELETE` | `/api/vulnerabilities/:id` | All · All* · Admin, Analyst | Read, update or delete a finding |
| `GET` `POST` | `/api/scans` | Admin, Analyst | Scan history, or start a scan (streams NDJSON) |
| `GET` | `/api/audit-logs` | Admin, Analyst | Latest 100 audit entries, filterable |
| `GET` `PATCH` | `/api/notifications` | Signed in | List or mark notifications as read |
| `POST` | `/api/organizations` | Signed in | Create a workspace |
| `POST` | `/api/organizations/switch` | Member | Switch the active workspace |
| `GET` `POST` `PATCH` `DELETE` | `/api/organizations/members` | All · Admin | List, add, change role or remove members |
| `GET` `DELETE` | `/api/demo-data` | Admin | Find or remove old sample data |

<sub>* Developers can only change `status` and `remediation_notes`. This is enforced in the route and again by a database trigger.</sub>

<br/>

## ✦ Project structure

```text
PatchPilot/
├── src/
│   ├── app/
│   │   ├── (app)/              # Signed-in pages: dashboard, projects, vulnerabilities,
│   │   │                       #   scans, analytics, audit-logs, settings
│   │   ├── api/                # Route handlers (see API reference)
│   │   ├── login/ signup/ reset-password/
│   │   └── page.tsx            # Public homepage
│   ├── components/
│   │   ├── scans/              # Live scan console
│   │   ├── three/              # Lazy-loaded 3D hero and auth scenes
│   │   ├── dashboard/ analytics/ vulnerabilities/ projects/ audit/ settings/
│   │   └── ui/                 # Buttons, dialogs, inputs, badges, cards
│   ├── lib/
│   │   ├── scanner/            # github.ts · ai-review.ts · dependencies.ts · run-scan.ts · scan-limits.ts
│   │   ├── security/           # rbac.ts · cvss.ts · rate-limit.ts · errors.ts · http.ts
│   │   ├── auth/ data/ supabase/ validations/
│   └── proxy.ts                # Session guard for protected routes
├── supabase/migrations/        # 5 ordered SQL migrations
├── tests/
│   ├── unit/                   # Vitest: RBAC, CVSS, scanner, Groq, rate limits, UI
│   └── e2e/                    # Playwright: auth and security flows
└── docs/                       # Coursework documentation and screenshots
```

<br/>

## ✦ Testing

```bash
npm run typecheck    # TypeScript, no emit
npm run lint         # ESLint
npm run test:run     # 70 Vitest unit tests
npm run test:e2e     # Playwright end-to-end tests
npm run build        # Production build
```

| Suite | Covers |
|:---|:---|
| `api-rbac` · `rbac` | Every role against every protected action |
| `cvss` | Score-to-severity bands and vector validation |
| `scanner` · `groq-review` | File selection, manifest parsing, provider choice, retries, partial results |
| `scan-limits` · `rate-limit-and-errors` | Quotas, concurrency, safe user-facing error messages |
| `validations` · `dashboard-metrics` · `ui-components` | Zod schemas, KPI maths, components |

The database migrations were also tested against a real Postgres 17 instance, both before and after the deletion fix.

<br/>

## ✦ Design

- **Monochrome with one accent.** Everything is black and white; red (`#DC2626`) is used only for primary actions, links, active states and critical alerts.
- **Severity is never shown by color alone.** Every badge has a text label and an icon.
- **Accessible.** WCAG AA contrast, visible focus rings and full keyboard navigation.
- **Respectful 3D.** The hero scene loads after the page is idle, caps pixel density at 2×, pauses when off screen and shows a static image on phones or when *reduce motion* is on.

<br/>

## ✦ Roadmap

- [x] Multi-tenant workspaces with RBAC and RLS
- [x] AI code review with Groq, Ollama and Claude
- [x] Dependency CVE scanning with OSV.dev
- [x] Database-backed scan quotas
- [x] Email confirmation with custom SMTP
- [x] Safe account and workspace deletion
- [ ] Pattern-based detection of hard-coded secrets
- [ ] Scheduled scans and scans on every push
- [ ] PDF and CSV export of findings
- [ ] Sign in with Google
- [ ] SBOM import (CycloneDX / SPDX)

<br/>

## ✦ Documentation

Full software engineering documentation lives in [`docs/`](docs/):

| Document | Contents |
|:---|:---|
| [01 · Project overview and feasibility](docs/01-project-overview-and-feasibility.md) | Problem, goals, scope, feasibility |
| [02 · SRS and requirements](docs/02-srs-and-requirements.md) | Functional and non-functional requirements |
| [03 · System architecture and diagrams](docs/03-system-architecture-and-diagrams.md) | UML, DFD and sequence diagrams |
| [04 · Database schema and security](docs/04-database-schema-and-security.md) | ERD, RLS policies, triggers |
| [05 · Testing and deployment](docs/05-testing-and-deployment.md) | Test plan and deployment guide |

<br/>

<div align="center">

**Built by [Lakshya Gupta](https://github.com/Lakshya0023)**

If PatchPilot helped you, consider giving it a ⭐

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:dc2626,40:1f1f1f,100:0a0a0a&height=120&section=footer" alt="" width="100%"/>

</div>
