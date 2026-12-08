-- PatchPilot Realistic Demonstration Seed Data
-- Run this in the Supabase SQL Editor AFTER running migrations and signing up your first user.
-- Alternatively, sign in to PatchPilot as an Admin and click "Load Demo Dataset" in the dashboard.

DO $$
DECLARE
  v_user_id uuid;
  v_user_email text;
  v_org_id uuid;
  v_proj_payments uuid;
  v_proj_auth uuid;
  v_proj_portal uuid;
  v_proj_ml uuid;
  v_existing_projects integer;
BEGIN
  -- Locate the earliest registered user profile and their active organization
  SELECT p.id, p.email, p.active_organization_id
  INTO v_user_id, v_user_email, v_org_id
  FROM public.profiles p
  ORDER BY p.created_at ASC
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE NOTICE 'No user profile found yet. Sign up first via /signup or Supabase Auth, then re-run seed.sql.';
    RETURN;
  END IF;

  IF v_org_id IS NULL THEN
    SELECT om.organization_id INTO v_org_id
    FROM public.organization_members om
    WHERE om.user_id = v_user_id
    ORDER BY om.created_at ASC
    LIMIT 1;
  END IF;

  IF v_org_id IS NULL THEN
    RAISE NOTICE 'User % has no organization yet. Skipping seed.', v_user_email;
    RETURN;
  END IF;

  SELECT count(*) INTO v_existing_projects
  FROM public.projects
  WHERE organization_id = v_org_id;

  IF v_existing_projects > 0 THEN
    RAISE NOTICE 'Organization % already contains projects. Skipping duplicate seed.', v_org_id;
    RETURN;
  END IF;

  -- Seed 4 realistic SDLC projects
  INSERT INTO public.projects (organization_id, name, slug, description, status, environment, repository_url, owner_id, created_by)
  VALUES (
    v_org_id,
    'Payments Core API',
    'payments-core-api',
    'PCI-DSS scoped payment orchestration service handling tokenization, ledger settlements, and webhook signature verification.',
    'active',
    'production',
    'https://github.com/patchpilot-demo/payments-core-api',
    v_user_id,
    v_user_id
  )
  RETURNING id INTO v_proj_payments;

  INSERT INTO public.projects (organization_id, name, slug, description, status, environment, repository_url, owner_id, created_by)
  VALUES (
    v_org_id,
    'Identity & SSO Gateway',
    'identity-sso-gateway',
    'OAuth 2.1 / OIDC identity broker, MFA challenge engine, and JWT session token rotation gateway.',
    'in_review',
    'production',
    'https://github.com/patchpilot-demo/identity-sso-gateway',
    v_user_id,
    v_user_id
  )
  RETURNING id INTO v_proj_auth;

  INSERT INTO public.projects (organization_id, name, slug, description, status, environment, repository_url, owner_id, created_by)
  VALUES (
    v_org_id,
    'Customer Portal Web',
    'customer-portal-web',
    'Next.js customer self-service console for invoice downloads, team management, and API credential rotation.',
    'active',
    'staging',
    'https://github.com/patchpilot-demo/customer-portal-web',
    v_user_id,
    v_user_id
  )
  RETURNING id INTO v_proj_portal;

  INSERT INTO public.projects (organization_id, name, slug, description, status, environment, repository_url, owner_id, created_by)
  VALUES (
    v_org_id,
    'Telemetry Ingestion Pipeline',
    'telemetry-ingestion-pipeline',
    'High-throughput webhook and event ingestion workers parsing security logs and SBOM artifacts.',
    'on_hold',
    'internal',
    'https://github.com/patchpilot-demo/telemetry-ingestion',
    v_user_id,
    v_user_id
  )
  RETURNING id INTO v_proj_ml;

  -- Seed 12 realistic vulnerabilities spanning severities, statuses, and recent discovery dates
  INSERT INTO public.vulnerabilities (
    organization_id, project_id, title, description, severity, cvss_score, cvss_vector, cwe_id,
    status, affected_component, assigned_to, reported_by, discovered_at, resolved_at, remediation_notes
  ) VALUES
  (
    v_org_id, v_proj_payments,
    'SQL Injection in Settlement Export Filter',
    'Unsanitized query sorting parameter passed into dynamic ORDER BY clause in settlement reconciliation export endpoint, enabling time-based blind SQL extraction.',
    'critical', 9.8, 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H', 'CWE-89',
    'open', 'src/services/settlement-export.ts', v_user_id, v_user_id,
    now() - interval '2 days', NULL,
    'Replace dynamic string interpolation with strict allowlisted column mapping and parameterized query builder.'
  ),
  (
    v_org_id, v_proj_auth,
    'JWT Algorithm Confusion Allowing Unsigned Token Acceptance',
    'Token verification middleware falls back to accepting symmetric HS256 signatures when kid header is omitted on legacy federation routes.',
    'critical', 9.1, 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N', 'CWE-347',
    'in_progress', 'src/auth/jwt-verifier.ts', v_user_id, v_user_id,
    now() - interval '5 days', NULL,
    'Pin allowed algorithms explicitly to RS256/EdDSA and reject missing kid headers.'
  ),
  (
    v_org_id, v_proj_payments,
    'Broken Object-Level Authorization on Refund Endpoint',
    'Authenticated merchant users can query refund metadata belonging to sibling tenant accounts by iterating UUIDv4-adjacent numeric invoice references.',
    'high', 8.2, 'CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:L/A:N', 'CWE-639',
    'in_review', 'POST /api/v2/refunds/[id]', v_user_id, v_user_id,
    now() - interval '8 days', NULL,
    'Enforce organization_id scope predicate in PostgreSQL RLS and server handler.'
  ),
  (
    v_org_id, v_proj_portal,
    'Stored XSS in Markdown Release Notes Renderer',
    'Raw HTML script attributes inside custom anchor tags bypass sanitizer configuration in customer changelog preview.',
    'high', 7.4, 'CVSS:3.1/AV:N/AC:L/PR:L/UI:R/S:C/C:L/I:H/A:N', 'CWE-79',
    'resolved', 'src/components/ReleaseNotes.tsx', v_user_id, v_user_id,
    now() - interval '18 days', now() - interval '12 days',
    'Enabled strict DOMPurify profile disallowing javascript: URIs and inline event handlers.'
  ),
  (
    v_org_id, v_proj_ml,
    'Server-Side Request Forgery in Webhook Health Probe',
    'User-supplied webhook callback URLs are fetched without blocking link-local metadata IP ranges (169.254.169.254).',
    'high', 8.6, 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:N/A:N', 'CWE-918',
    'open', 'src/workers/webhook-prober.ts', v_user_id, v_user_id,
    now() - interval '4 days', NULL,
    'Resolve DNS prior to socket connection, enforce egress allowlist, and block RFC1918/link-local CIDRs.'
  ),
  (
    v_org_id, v_proj_auth,
    'Missing Rate Limiting on Password Reset Initiation',
    'Password reset endpoint lacks per-IP and per-account sliding-window rate limits, permitting email flooding and account enumeration timing side-channels.',
    'medium', 5.8, 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:L', 'CWE-307',
    'in_progress', 'POST /api/auth/reset-password', v_user_id, v_user_id,
    now() - interval '11 days', NULL,
    'Added sliding-window rate limiter (5 req / 15m) and normalized response latency.'
  ),
  (
    v_org_id, v_proj_portal,
    'Session Cookie Missing SameSite=Lax Enforcement on Subdomain Callback',
    'Legacy OAuth callback helper sets transient state cookie without Explicit SameSite attribute.',
    'medium', 5.4, 'CVSS:3.1/AV:N/AC:H/PR:N/UI:R/S:U/C:L/I:L/A:N', 'CWE-352',
    'resolved', 'src/app/api/auth/callback/route.ts', v_user_id, v_user_id,
    now() - interval '24 days', now() - interval '19 days',
    'Configured HttpOnly, Secure, and SameSite=Lax flags across all auth cookies.'
  ),
  (
    v_org_id, v_proj_payments,
    'Outdated TLS 1.1 Cipher Suite Permitted on Legacy Ingress',
    'Secondary webhook listener accepts TLS 1.1 CBC ciphers flagged during quarterly external perimeter scan.',
    'medium', 5.3, 'CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:N/A:N', 'CWE-327',
    'open', 'infra/ingress-tls.yaml', v_user_id, v_user_id,
    now() - interval '14 days', NULL,
    'Restrict TLS minimum version to TLSv1.2+ with AEAD cipher suites only.'
  ),
  (
    v_org_id, v_proj_ml,
    'Unbounded JSON Payload Parsing in SBOM Upload Route',
    'Multipart SBOM ingestion accepts payloads above 25MB in memory prior to schema validation, risking worker OOM.',
    'medium', 4.9, 'CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:N/I:N/A:H', 'CWE-400',
    'resolved', 'POST /api/sbom/ingest', v_user_id, v_user_id,
    now() - interval '22 days', now() - interval '15 days',
    'Added streaming byte-limit check at 2MB before JSON.parse.'
  ),
  (
    v_org_id, v_proj_portal,
    'Verbose Stack Trace Returned on Malformed UUID Parameter',
    'Invalid UUID route parameters bubble raw database cast exception strings in staging error response.',
    'low', 3.1, 'CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:L/I:N/A:N', 'CWE-209',
    'resolved', 'src/app/api/projects/[id]/route.ts', v_user_id, v_user_id,
    now() - interval '27 days', now() - interval '25 days',
    'Validate route UUIDs upfront with Zod and return standardized 400 JSON error.'
  ),
  (
    v_org_id, v_proj_auth,
    'Content-Security-Policy Missing frame-ancestors Directive',
    'Login route sets X-Frame-Options: DENY but lacks modern CSP frame-ancestors defense-in-depth.',
    'low', 3.5, 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:N/I:L/A:N', 'CWE-1021',
    'accepted_risk', 'next.config.ts', v_user_id, v_user_id,
    now() - interval '15 days', NULL,
    'Scheduled addition of strict CSP frame-ancestors ''none'' in upcoming header hardening sprint.'
  ),
  (
    v_org_id, v_proj_portal,
    'Server Version Banner Exposed in Static Asset Response Header',
    'Edge proxy includes non-sensitive build identifier header useful for fingerprinting.',
    'informational', 0.0, 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N', 'CWE-200',
    'open', 'edge-proxy.conf', v_user_id, v_user_id,
    now() - interval '9 days', NULL,
    'Strip X-Powered-By and internal build headers at CDN edge.'
  );

  RAISE NOTICE 'Successfully seeded 4 projects and 12 vulnerabilities for organization %.', v_org_id;
END $$;
