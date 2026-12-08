-- PatchPilot AI & Dependency Scanning
-- Migration: 202612080001_ai_scans.sql
-- Idempotent: safe to run more than once in the Supabase SQL Editor.
--
-- Adds:
--   * public.scans                      - one row per scan run (repository or pasted code)
--   * vulnerabilities.source            - 'manual' | 'ai_code_review' | 'dependency_scan'
--   * vulnerabilities.scan_id           - the scan that discovered the finding
--   * vulnerabilities.fingerprint       - stable hash so re-scans never duplicate findings

-- 1. Scans table --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('repository', 'snippet')),
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
  target text NOT NULL DEFAULT '',
  commit_sha text,
  files_analyzed integer NOT NULL DEFAULT 0 CHECK (files_analyzed >= 0),
  dependencies_checked integer NOT NULL DEFAULT 0 CHECK (dependencies_checked >= 0),
  findings_total integer NOT NULL DEFAULT 0 CHECK (findings_total >= 0),
  findings_new integer NOT NULL DEFAULT 0 CHECK (findings_new >= 0),
  ai_model text,
  summary text NOT NULL DEFAULT '',
  error_message text,
  started_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_scans_org_started ON public.scans(organization_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_scans_project ON public.scans(project_id, started_at DESC);

DROP TRIGGER IF EXISTS trg_scans_updated_at ON public.scans;
CREATE TRIGGER trg_scans_updated_at
  BEFORE UPDATE ON public.scans
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Keep scan tenant-consistent with its project (mirrors enforce_vulnerability_integrity)
CREATE OR REPLACE FUNCTION public.enforce_scan_integrity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_project_org_id uuid;
BEGIN
  SELECT organization_id INTO v_project_org_id FROM public.projects WHERE id = NEW.project_id;
  IF v_project_org_id IS NULL THEN
    RAISE EXCEPTION 'Referenced project does not exist';
  END IF;
  IF NEW.organization_id <> v_project_org_id THEN
    RAISE EXCEPTION 'Scan organization_id must match parent project organization_id';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_scans_integrity ON public.scans;
CREATE TRIGGER trg_scans_integrity
  BEFORE INSERT OR UPDATE ON public.scans
  FOR EACH ROW EXECUTE FUNCTION public.enforce_scan_integrity();

ALTER TABLE public.scans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "scans_select_org_members" ON public.scans;
CREATE POLICY "scans_select_org_members"
  ON public.scans FOR SELECT
  TO authenticated
  USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS "scans_insert_admin_or_analyst" ON public.scans;
CREATE POLICY "scans_insert_admin_or_analyst"
  ON public.scans FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_org_role(organization_id, ARRAY['admin', 'security_analyst'])
    AND started_by = auth.uid()
  );

DROP POLICY IF EXISTS "scans_update_admin_or_analyst" ON public.scans;
CREATE POLICY "scans_update_admin_or_analyst"
  ON public.scans FOR UPDATE
  TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['admin', 'security_analyst']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['admin', 'security_analyst']));

DROP POLICY IF EXISTS "scans_delete_admin_only" ON public.scans;
CREATE POLICY "scans_delete_admin_only"
  ON public.scans FOR DELETE
  TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['admin']));

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.scans TO authenticated;

-- 2. Vulnerability provenance + de-duplication -------------------------------
ALTER TABLE public.vulnerabilities
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'manual';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'vulnerabilities_source_check'
  ) THEN
    ALTER TABLE public.vulnerabilities
      ADD CONSTRAINT vulnerabilities_source_check
      CHECK (source IN ('manual', 'ai_code_review', 'dependency_scan'));
  END IF;
END;
$$;

ALTER TABLE public.vulnerabilities
  ADD COLUMN IF NOT EXISTS scan_id uuid REFERENCES public.scans(id) ON DELETE SET NULL;

ALTER TABLE public.vulnerabilities
  ADD COLUMN IF NOT EXISTS fingerprint text;

CREATE UNIQUE INDEX IF NOT EXISTS uq_vulnerabilities_project_fingerprint
  ON public.vulnerabilities(project_id, fingerprint)
  WHERE fingerprint IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_vulnerabilities_scan_id ON public.vulnerabilities(scan_id);
CREATE INDEX IF NOT EXISTS idx_vulnerabilities_source ON public.vulnerabilities(organization_id, source);
