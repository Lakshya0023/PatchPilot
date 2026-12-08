-- PatchPilot Row Level Security (RLS), RBAC Helpers, Audit Triggers & Secure RPCs
-- Migration: 202612060002_rls_and_security.sql

-- ============================================================================
-- 1. SECURITY DEFINER RBAC Helper Functions (prevent RLS policy recursion)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_org_member(p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members
    WHERE organization_id = p_org_id
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.get_org_role(p_org_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.organization_members
  WHERE organization_id = p_org_id
    AND user_id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.has_org_role(p_org_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members
    WHERE organization_id = p_org_id
      AND user_id = auth.uid()
      AND role = ANY(p_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.shares_organization(p_other_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members m1
    JOIN public.organization_members m2
      ON m1.organization_id = m2.organization_id
    WHERE m1.user_id = auth.uid()
      AND m2.user_id = p_other_user_id
  );
$$;

-- ============================================================================
-- 2. Enable RLS on ALL exposed tables
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vulnerabilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. Row Level Security Policies
-- ============================================================================

-- PROFILES
CREATE POLICY "profiles_select_self_or_org_peers"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.shares_organization(id));

CREATE POLICY "profiles_insert_self"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_self"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ORGANIZATIONS
CREATE POLICY "organizations_select_members"
  ON public.organizations FOR SELECT
  TO authenticated
  USING (public.is_org_member(id));

CREATE POLICY "organizations_insert_authenticated"
  ON public.organizations FOR INSERT
  TO authenticated
  WITH CHECK (created_by = auth.uid());

CREATE POLICY "organizations_update_admin"
  ON public.organizations FOR UPDATE
  TO authenticated
  USING (public.has_org_role(id, ARRAY['admin']))
  WITH CHECK (public.has_org_role(id, ARRAY['admin']));

CREATE POLICY "organizations_delete_admin"
  ON public.organizations FOR DELETE
  TO authenticated
  USING (public.has_org_role(id, ARRAY['admin']));

-- ORGANIZATION MEMBERS
CREATE POLICY "org_members_select_members"
  ON public.organization_members FOR SELECT
  TO authenticated
  USING (public.is_org_member(organization_id));

CREATE POLICY "org_members_insert_admin_only"
  ON public.organization_members FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_org_role(organization_id, ARRAY['admin'])
    AND user_id <> auth.uid()
  );

CREATE POLICY "org_members_update_admin_only_non_self"
  ON public.organization_members FOR UPDATE
  TO authenticated
  USING (
    public.has_org_role(organization_id, ARRAY['admin'])
    AND user_id <> auth.uid()
  )
  WITH CHECK (
    public.has_org_role(organization_id, ARRAY['admin'])
    AND user_id <> auth.uid()
  );

CREATE POLICY "org_members_delete_admin_only_non_self"
  ON public.organization_members FOR DELETE
  TO authenticated
  USING (
    public.has_org_role(organization_id, ARRAY['admin'])
    AND user_id <> auth.uid()
  );

-- PROJECTS
CREATE POLICY "projects_select_org_members"
  ON public.projects FOR SELECT
  TO authenticated
  USING (public.is_org_member(organization_id));

CREATE POLICY "projects_insert_admin_or_analyst"
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_org_role(organization_id, ARRAY['admin', 'security_analyst'])
  );

CREATE POLICY "projects_update_admin_or_analyst"
  ON public.projects FOR UPDATE
  TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['admin', 'security_analyst']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['admin', 'security_analyst']));

CREATE POLICY "projects_delete_admin_only"
  ON public.projects FOR DELETE
  TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['admin']));

-- VULNERABILITIES
CREATE POLICY "vulnerabilities_select_org_members"
  ON public.vulnerabilities FOR SELECT
  TO authenticated
  USING (public.is_org_member(organization_id));

CREATE POLICY "vulnerabilities_insert_admin_or_analyst"
  ON public.vulnerabilities FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_org_role(organization_id, ARRAY['admin', 'security_analyst'])
  );

CREATE POLICY "vulnerabilities_update_org_roles"
  ON public.vulnerabilities FOR UPDATE
  TO authenticated
  USING (
    public.has_org_role(organization_id, ARRAY['admin', 'security_analyst', 'developer'])
  )
  WITH CHECK (
    public.has_org_role(organization_id, ARRAY['admin', 'security_analyst', 'developer'])
  );

CREATE POLICY "vulnerabilities_delete_admin_or_analyst"
  ON public.vulnerabilities FOR DELETE
  TO authenticated
  USING (
    public.has_org_role(organization_id, ARRAY['admin', 'security_analyst'])
  );

-- AUDIT LOGS (read-only for admin/security_analyst; append-only via triggers & RPC)
CREATE POLICY "audit_logs_select_admin_or_analyst"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (
    public.has_org_role(organization_id, ARRAY['admin', 'security_analyst'])
  );
-- Intentionally NO INSERT, UPDATE, or DELETE policies on audit_logs.

-- NOTIFICATIONS
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    AND public.is_org_member(organization_id)
  );

CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid()
    AND public.is_org_member(organization_id)
  )
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_org_member(organization_id)
  );

CREATE POLICY "notifications_delete_own"
  ON public.notifications FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ============================================================================
-- 4. Anti-Privilege-Escalation & Integrity Triggers
-- ============================================================================

-- Ensure profile.active_organization_id can only reference an org the user belongs to
CREATE OR REPLACE FUNCTION public.validate_profile_active_org()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.active_organization_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.organization_members
      WHERE organization_id = NEW.active_organization_id
        AND user_id = NEW.id
    ) THEN
      RAISE EXCEPTION 'Cannot switch active organization to an organization you do not belong to';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_validate_active_org
  BEFORE UPDATE OF active_organization_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.validate_profile_active_org();

-- Prevent self-role escalation and ensure at least one admin remains per organization
CREATE OR REPLACE FUNCTION public.guard_organization_member_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_remaining_admins integer;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.organization_id <> OLD.organization_id OR NEW.user_id <> OLD.user_id THEN
      RAISE EXCEPTION 'Cannot reassign organization_id or user_id on membership record';
    END IF;

    IF auth.uid() IS NOT NULL AND NEW.user_id = auth.uid() AND NEW.role <> OLD.role THEN
      RAISE EXCEPTION 'Users cannot modify their own organization role';
    END IF;

    IF OLD.role = 'admin' AND NEW.role <> 'admin' THEN
      SELECT count(*) INTO v_remaining_admins
      FROM public.organization_members
      WHERE organization_id = OLD.organization_id
        AND role = 'admin'
        AND id <> OLD.id;

      IF v_remaining_admins = 0 THEN
        RAISE EXCEPTION 'Organization must retain at least one admin';
      END IF;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.role = 'admin' THEN
      SELECT count(*) INTO v_remaining_admins
      FROM public.organization_members
      WHERE organization_id = OLD.organization_id
        AND role = 'admin'
        AND id <> OLD.id;

      IF v_remaining_admins = 0 THEN
        RAISE EXCEPTION 'Cannot remove the last admin from an organization';
      END IF;
    END IF;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_guard_org_member_changes
  BEFORE UPDATE OR DELETE ON public.organization_members
  FOR EACH ROW EXECUTE FUNCTION public.guard_organization_member_changes();

-- Restrict developer updates on vulnerabilities to status and remediation_notes only
CREATE OR REPLACE FUNCTION public.restrict_developer_vulnerability_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  v_role := public.get_org_role(NEW.organization_id);

  IF v_role = 'developer' THEN
    IF NEW.organization_id IS DISTINCT FROM OLD.organization_id
       OR NEW.project_id IS DISTINCT FROM OLD.project_id
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.severity IS DISTINCT FROM OLD.severity
       OR NEW.cvss_score IS DISTINCT FROM OLD.cvss_score
       OR NEW.cvss_vector IS DISTINCT FROM OLD.cvss_vector
       OR NEW.cwe_id IS DISTINCT FROM OLD.cwe_id
       OR NEW.affected_component IS DISTINCT FROM OLD.affected_component
       OR NEW.assigned_to IS DISTINCT FROM OLD.assigned_to
       OR NEW.reported_by IS DISTINCT FROM OLD.reported_by
       OR NEW.discovered_at IS DISTINCT FROM OLD.discovered_at
    THEN
      RAISE EXCEPTION 'Developers may only update vulnerability status and remediation notes';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_restrict_developer_vuln_update
  BEFORE UPDATE ON public.vulnerabilities
  FOR EACH ROW EXECUTE FUNCTION public.restrict_developer_vulnerability_update();

-- ============================================================================
-- 5. Onboarding Trigger (auth.users -> profiles + starter organization)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name text;
  v_org_name text;
  v_slug text;
  v_org_id uuid;
BEGIN
  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    split_part(NEW.email, '@', 1)
  );

  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, lower(NEW.email), v_full_name);

  -- Always ignore any client-supplied role; user becomes admin only of a brand-new workspace
  v_org_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'organization_name'), ''),
    v_full_name || '''s Security Workspace'
  );
  IF char_length(v_org_name) < 2 THEN
    v_org_name := 'PatchPilot Workspace';
  END IF;
  v_org_name := left(v_org_name, 100);

  v_slug := regexp_replace(lower(v_org_name), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' FROM v_slug);
  IF v_slug = '' THEN
    v_slug := 'workspace';
  END IF;
  v_slug := left(v_slug, 48) || '-' || substr(replace(NEW.id::text, '-', ''), 1, 8);

  INSERT INTO public.organizations (name, slug, description, created_by)
  VALUES (v_org_name, v_slug, 'Default security engineering workspace', NEW.id)
  RETURNING id INTO v_org_id;

  INSERT INTO public.organization_members (organization_id, user_id, role, invited_by)
  VALUES (v_org_id, NEW.id, 'admin', NEW.id);

  UPDATE public.profiles
  SET active_organization_id = v_org_id
  WHERE id = NEW.id;

  INSERT INTO public.audit_logs (organization_id, actor_id, actor_email, action, resource_type, resource_id, metadata)
  VALUES (
    v_org_id,
    NEW.id,
    lower(NEW.email),
    'organization.created',
    'organization',
    v_org_id,
    jsonb_build_object('name', v_org_name, 'via', 'signup_onboarding')
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ============================================================================
-- 6. Automatic Immutable Audit Logging Triggers
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_actor_email()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.audit_project_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_actor_email text := public.get_actor_email();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (organization_id, actor_id, actor_email, action, resource_type, resource_id, metadata)
    VALUES (
      NEW.organization_id,
      v_actor_id,
      v_actor_email,
      'project.created',
      'project',
      NEW.id,
      jsonb_build_object('name', NEW.name, 'status', NEW.status, 'environment', NEW.environment)
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO public.audit_logs (organization_id, actor_id, actor_email, action, resource_type, resource_id, metadata)
    VALUES (
      NEW.organization_id,
      v_actor_id,
      v_actor_email,
      'project.updated',
      'project',
      NEW.id,
      jsonb_build_object(
        'name', NEW.name,
        'old_status', OLD.status,
        'new_status', NEW.status,
        'environment', NEW.environment
      )
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs (organization_id, actor_id, actor_email, action, resource_type, resource_id, metadata)
    VALUES (
      OLD.organization_id,
      v_actor_id,
      v_actor_email,
      'project.deleted',
      'project',
      OLD.id,
      jsonb_build_object('name', OLD.name, 'status', OLD.status)
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_audit_projects
  AFTER INSERT OR UPDATE OR DELETE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.audit_project_changes();

CREATE OR REPLACE FUNCTION public.audit_vulnerability_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_actor_email text := public.get_actor_email();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (organization_id, actor_id, actor_email, action, resource_type, resource_id, metadata)
    VALUES (
      NEW.organization_id,
      v_actor_id,
      v_actor_email,
      'vulnerability.created',
      'vulnerability',
      NEW.id,
      jsonb_build_object(
        'title', NEW.title,
        'severity', NEW.severity,
        'cvss_score', NEW.cvss_score,
        'status', NEW.status,
        'project_id', NEW.project_id
      )
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO public.audit_logs (organization_id, actor_id, actor_email, action, resource_type, resource_id, metadata)
    VALUES (
      NEW.organization_id,
      v_actor_id,
      v_actor_email,
      'vulnerability.updated',
      'vulnerability',
      NEW.id,
      jsonb_build_object(
        'title', NEW.title,
        'old_severity', OLD.severity,
        'new_severity', NEW.severity,
        'old_status', OLD.status,
        'new_status', NEW.status,
        'cvss_score', NEW.cvss_score,
        'assigned_to', NEW.assigned_to
      )
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs (organization_id, actor_id, actor_email, action, resource_type, resource_id, metadata)
    VALUES (
      OLD.organization_id,
      v_actor_id,
      v_actor_email,
      'vulnerability.deleted',
      'vulnerability',
      OLD.id,
      jsonb_build_object(
        'title', OLD.title,
        'severity', OLD.severity,
        'status', OLD.status,
        'project_id', OLD.project_id
      )
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_audit_vulnerabilities
  AFTER INSERT OR UPDATE OR DELETE ON public.vulnerabilities
  FOR EACH ROW EXECUTE FUNCTION public.audit_vulnerability_changes();

CREATE OR REPLACE FUNCTION public.audit_member_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_actor_email text := public.get_actor_email();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.audit_logs (organization_id, actor_id, actor_email, action, resource_type, resource_id, metadata)
    VALUES (
      NEW.organization_id,
      v_actor_id,
      v_actor_email,
      'member.added',
      'member',
      NEW.id,
      jsonb_build_object('target_user_id', NEW.user_id, 'role', NEW.role)
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    INSERT INTO public.audit_logs (organization_id, actor_id, actor_email, action, resource_type, resource_id, metadata)
    VALUES (
      NEW.organization_id,
      v_actor_id,
      v_actor_email,
      'member.role_updated',
      'member',
      NEW.id,
      jsonb_build_object('target_user_id', NEW.user_id, 'old_role', OLD.role, 'new_role', NEW.role)
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs (organization_id, actor_id, actor_email, action, resource_type, resource_id, metadata)
    VALUES (
      OLD.organization_id,
      v_actor_id,
      v_actor_email,
      'member.removed',
      'member',
      OLD.id,
      jsonb_build_object('target_user_id', OLD.user_id, 'role', OLD.role)
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_audit_org_members
  AFTER INSERT OR UPDATE OR DELETE ON public.organization_members
  FOR EACH ROW EXECUTE FUNCTION public.audit_member_changes();

-- ============================================================================
-- 7. Automatic Notifications Trigger on Vulnerabilities
-- ============================================================================

CREATE OR REPLACE FUNCTION public.notify_on_vulnerability_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.assigned_to IS NOT NULL THEN
      INSERT INTO public.notifications (organization_id, user_id, title, message, severity, link)
      VALUES (
        NEW.organization_id,
        NEW.assigned_to,
        'Assigned vulnerability: ' || left(NEW.title, 80),
        'Severity ' || upper(NEW.severity) || ' (CVSS ' || NEW.cvss_score::text || ') in ' || NEW.affected_component,
        CASE WHEN NEW.severity IN ('critical', 'high', 'medium', 'low') THEN NEW.severity ELSE 'info' END,
        '/vulnerabilities?highlight=' || NEW.id::text
      );
    ELSIF NEW.severity IN ('critical', 'high') THEN
      INSERT INTO public.notifications (organization_id, user_id, title, message, severity, link)
      SELECT
        NEW.organization_id,
        om.user_id,
        upper(NEW.severity) || ' finding reported',
        left(NEW.title, 120) || ' (CVSS ' || NEW.cvss_score::text || ')',
        NEW.severity,
        '/vulnerabilities?highlight=' || NEW.id::text
      FROM public.organization_members om
      WHERE om.organization_id = NEW.organization_id
        AND om.role IN ('admin', 'security_analyst')
        AND om.user_id IS DISTINCT FROM auth.uid();
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.assigned_to IS NOT NULL AND NEW.assigned_to IS DISTINCT FROM OLD.assigned_to THEN
      INSERT INTO public.notifications (organization_id, user_id, title, message, severity, link)
      VALUES (
        NEW.organization_id,
        NEW.assigned_to,
        'Vulnerability assigned to you',
        left(NEW.title, 120) || ' (' || upper(NEW.severity) || ')',
        CASE WHEN NEW.severity IN ('critical', 'high', 'medium', 'low') THEN NEW.severity ELSE 'info' END,
        '/vulnerabilities?highlight=' || NEW.id::text
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notify_vulnerabilities
  AFTER INSERT OR UPDATE ON public.vulnerabilities
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_vulnerability_event();

-- ============================================================================
-- 8. Secure RPC Functions for Org Creation, Member Management & Auth Audit Logs
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_organization(p_name text, p_description text DEFAULT '')
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_clean_name text := trim(p_name);
  v_slug text;
  v_org_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF char_length(v_clean_name) < 2 OR char_length(v_clean_name) > 100 THEN
    RAISE EXCEPTION 'Organization name must be between 2 and 100 characters';
  END IF;

  v_slug := regexp_replace(lower(v_clean_name), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' FROM v_slug);
  IF v_slug = '' THEN
    v_slug := 'org';
  END IF;
  v_slug := left(v_slug, 48) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  INSERT INTO public.organizations (name, slug, description, created_by)
  VALUES (v_clean_name, v_slug, COALESCE(trim(p_description), ''), v_user_id)
  RETURNING id INTO v_org_id;

  INSERT INTO public.organization_members (organization_id, user_id, role, invited_by)
  VALUES (v_org_id, v_user_id, 'admin', v_user_id);

  UPDATE public.profiles
  SET active_organization_id = v_org_id
  WHERE id = v_user_id;

  INSERT INTO public.audit_logs (organization_id, actor_id, actor_email, action, resource_type, resource_id, metadata)
  VALUES (
    v_org_id,
    v_user_id,
    public.get_actor_email(),
    'organization.created',
    'organization',
    v_org_id,
    jsonb_build_object('name', v_clean_name)
  );

  RETURN v_org_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.add_organization_member(
  p_organization_id uuid,
  p_email text,
  p_role text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_target_user_id uuid;
  v_member_id uuid;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.has_org_role(p_organization_id, ARRAY['admin']) THEN
    RAISE EXCEPTION 'Only organization admins can add members';
  END IF;

  IF p_role NOT IN ('admin', 'security_analyst', 'developer') THEN
    RAISE EXCEPTION 'Invalid role specified';
  END IF;

  SELECT id INTO v_target_user_id
  FROM public.profiles
  WHERE lower(email) = lower(trim(p_email))
  LIMIT 1;

  IF v_target_user_id IS NULL THEN
    RAISE EXCEPTION 'No registered user found with that email address. The user must sign up first.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE organization_id = p_organization_id AND user_id = v_target_user_id
  ) THEN
    RAISE EXCEPTION 'User is already a member of this organization';
  END IF;

  INSERT INTO public.organization_members (organization_id, user_id, role, invited_by)
  VALUES (p_organization_id, v_target_user_id, p_role, v_actor_id)
  RETURNING id INTO v_member_id;

  -- Switch target user to this org if they currently lack an active organization
  UPDATE public.profiles
  SET active_organization_id = COALESCE(active_organization_id, p_organization_id)
  WHERE id = v_target_user_id;

  RETURN v_member_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_organization_member_role(
  p_organization_id uuid,
  p_target_user_id uuid,
  p_new_role text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.has_org_role(p_organization_id, ARRAY['admin']) THEN
    RAISE EXCEPTION 'Only organization admins can update member roles';
  END IF;

  IF p_target_user_id = v_actor_id THEN
    RAISE EXCEPTION 'Admins cannot modify their own role';
  END IF;

  IF p_new_role NOT IN ('admin', 'security_analyst', 'developer') THEN
    RAISE EXCEPTION 'Invalid role specified';
  END IF;

  UPDATE public.organization_members
  SET role = p_new_role
  WHERE organization_id = p_organization_id
    AND user_id = p_target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member not found in organization';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_organization_member(
  p_organization_id uuid,
  p_target_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_fallback_org_id uuid;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.has_org_role(p_organization_id, ARRAY['admin']) THEN
    RAISE EXCEPTION 'Only organization admins can remove members';
  END IF;

  IF p_target_user_id = v_actor_id THEN
    RAISE EXCEPTION 'Admins cannot remove themselves through member management';
  END IF;

  DELETE FROM public.organization_members
  WHERE organization_id = p_organization_id
    AND user_id = p_target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member not found in organization';
  END IF;

  SELECT organization_id INTO v_fallback_org_id
  FROM public.organization_members
  WHERE user_id = p_target_user_id
  ORDER BY created_at ASC
  LIMIT 1;

  UPDATE public.profiles
  SET active_organization_id = CASE
    WHEN active_organization_id = p_organization_id THEN v_fallback_org_id
    ELSE active_organization_id
  END
  WHERE id = p_target_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.log_security_event(
  p_organization_id uuid,
  p_action text,
  p_resource_type text,
  p_resource_id uuid DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb,
  p_ip_address text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_log_id uuid;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.is_org_member(p_organization_id) THEN
    RAISE EXCEPTION 'Unauthorized organization access';
  END IF;

  IF p_action NOT IN (
    'auth.login',
    'auth.logout',
    'auth.password_reset_requested',
    'export.vulnerabilities',
    'seed.demo_data'
  ) THEN
    RAISE EXCEPTION 'Unsupported security event action';
  END IF;

  IF p_resource_type NOT IN ('auth', 'organization', 'project', 'vulnerability', 'member') THEN
    RAISE EXCEPTION 'Invalid resource type';
  END IF;

  INSERT INTO public.audit_logs (
    organization_id,
    actor_id,
    actor_email,
    action,
    resource_type,
    resource_id,
    metadata,
    ip_address
  )
  VALUES (
    p_organization_id,
    v_actor_id,
    public.get_actor_email(),
    p_action,
    p_resource_type,
    p_resource_id,
    COALESCE(p_metadata, '{}'::jsonb),
    p_ip_address
  )
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_organization(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.add_organization_member(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_organization_member_role(uuid, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.remove_organization_member(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.log_security_event(uuid, text, text, uuid, jsonb, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_organization(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_organization_member(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_organization_member_role(uuid, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_organization_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_security_event(uuid, text, text, uuid, jsonb, text) TO authenticated;
