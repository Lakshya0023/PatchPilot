-- PatchPilot Initial Relational Database Schema
-- Migration: 202612060001_initial_schema.sql

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles (extends auth.users)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 1 AND 120),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Organizations (tenant isolation boundary)
CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  description text NOT NULL DEFAULT '',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Link profiles to their currently selected organization
ALTER TABLE public.profiles
  ADD COLUMN active_organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL;

-- 3. Organization Members (RBAC junction table)
CREATE TABLE public.organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin', 'security_analyst', 'developer')),
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT organization_members_org_user_unique UNIQUE (organization_id, user_id)
);

-- 4. Projects
CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'in_review', 'on_hold', 'archived')),
  environment text NOT NULL DEFAULT 'production' CHECK (environment IN ('production', 'staging', 'development', 'internal')),
  repository_url text,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT projects_org_slug_unique UNIQUE (organization_id, slug)
);

-- 5. Vulnerabilities
CREATE TABLE public.vulnerabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 200),
  description text NOT NULL CHECK (char_length(trim(description)) >= 5),
  severity text NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low', 'informational')),
  cvss_score numeric(3,1) NOT NULL CHECK (cvss_score >= 0.0 AND cvss_score <= 10.0),
  cvss_vector text,
  cwe_id text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'in_review', 'resolved', 'accepted_risk', 'false_positive')),
  affected_component text NOT NULL CHECK (char_length(trim(affected_component)) >= 1),
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reported_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  discovered_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  remediation_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Audit Logs (append-only security event trail)
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email text,
  action text NOT NULL CHECK (char_length(trim(action)) BETWEEN 2 AND 80),
  resource_type text NOT NULL CHECK (resource_type IN ('auth', 'organization', 'project', 'vulnerability', 'member')),
  resource_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 160),
  message text NOT NULL CHECK (char_length(trim(message)) >= 2),
  severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('critical', 'high', 'medium', 'low', 'info')),
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for query performance and tenant isolation checks
CREATE INDEX idx_profiles_active_org ON public.profiles(active_organization_id);
CREATE INDEX idx_org_members_org_id ON public.organization_members(organization_id);
CREATE INDEX idx_org_members_user_id ON public.organization_members(user_id);
CREATE INDEX idx_org_members_role ON public.organization_members(organization_id, role);

CREATE INDEX idx_projects_org_id ON public.projects(organization_id);
CREATE INDEX idx_projects_owner_id ON public.projects(owner_id);
CREATE INDEX idx_projects_status ON public.projects(organization_id, status);

CREATE INDEX idx_vulnerabilities_org_id ON public.vulnerabilities(organization_id);
CREATE INDEX idx_vulnerabilities_project_id ON public.vulnerabilities(project_id);
CREATE INDEX idx_vulnerabilities_severity ON public.vulnerabilities(organization_id, severity);
CREATE INDEX idx_vulnerabilities_status ON public.vulnerabilities(organization_id, status);
CREATE INDEX idx_vulnerabilities_assigned_to ON public.vulnerabilities(assigned_to);
CREATE INDEX idx_vulnerabilities_discovered_at ON public.vulnerabilities(organization_id, discovered_at DESC);

CREATE INDEX idx_audit_logs_org_created ON public.audit_logs(organization_id, created_at DESC);
CREATE INDEX idx_audit_logs_actor ON public.audit_logs(actor_id);
CREATE INDEX idx_audit_logs_action ON public.audit_logs(organization_id, action);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX idx_notifications_org ON public.notifications(organization_id);

-- Trigger function: maintain updated_at timestamps
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_organization_members_updated_at
  BEFORE UPDATE ON public.organization_members
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_vulnerabilities_updated_at
  BEFORE UPDATE ON public.vulnerabilities
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER trg_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Trigger function: enforce tenant consistency between vulnerabilities and parent project
-- and synchronize resolved_at timestamp automatically
CREATE OR REPLACE FUNCTION public.enforce_vulnerability_integrity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_project_org_id uuid;
BEGIN
  SELECT organization_id INTO v_project_org_id
  FROM public.projects
  WHERE id = NEW.project_id;

  IF v_project_org_id IS NULL THEN
    RAISE EXCEPTION 'Referenced project does not exist';
  END IF;

  IF NEW.organization_id <> v_project_org_id THEN
    RAISE EXCEPTION 'Vulnerability organization_id must match parent project organization_id';
  END IF;

  IF NEW.status = 'resolved' AND (TG_OP = 'INSERT' OR OLD.status <> 'resolved') THEN
    NEW.resolved_at = COALESCE(NEW.resolved_at, now());
  ELSIF NEW.status <> 'resolved' THEN
    NEW.resolved_at = NULL;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_vulnerabilities_integrity
  BEFORE INSERT OR UPDATE ON public.vulnerabilities
  FOR EACH ROW EXECUTE FUNCTION public.enforce_vulnerability_integrity();
