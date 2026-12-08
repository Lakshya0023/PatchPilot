-- PatchPilot Idempotent Grants & Trigger RLS Fix
-- Migration: 202612070001_fix_grants_and_rls.sql
-- Safe to run on an existing database in Supabase SQL Editor.

-- 1. Ensure authenticated role has explicit schema, table, and helper function privileges
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.organizations,
  public.organization_members,
  public.projects,
  public.vulnerabilities,
  public.notifications
TO authenticated;

GRANT SELECT, INSERT ON TABLE public.audit_logs TO authenticated;

GRANT EXECUTE ON FUNCTION
  public.is_org_member(uuid),
  public.get_org_role(uuid),
  public.has_org_role(uuid, text[]),
  public.shares_organization(uuid),
  public.get_actor_email()
TO authenticated;

-- 2. Allow internal trigger/RPC writes to audit_logs and notifications ONLY when
--    a SECURITY DEFINER function sets the transaction-local GUC `patchpilot.internal_write = 'on'`.
--    Direct client API inserts cannot set this GUC and remain blocked.
DROP POLICY IF EXISTS "audit_logs_insert_internal_only" ON public.audit_logs;
CREATE POLICY "audit_logs_insert_internal_only"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (current_setting('patchpilot.internal_write', true) = 'on');

DROP POLICY IF EXISTS "notifications_insert_internal_only" ON public.notifications;
CREATE POLICY "notifications_insert_internal_only"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (current_setting('patchpilot.internal_write', true) = 'on');

-- Ensure core project and vulnerability policies exist idempotently
DROP POLICY IF EXISTS "projects_select_org_members" ON public.projects;
CREATE POLICY "projects_select_org_members"
  ON public.projects FOR SELECT
  TO authenticated
  USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS "projects_insert_admin_or_analyst" ON public.projects;
CREATE POLICY "projects_insert_admin_or_analyst"
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_org_role(organization_id, ARRAY['admin', 'security_analyst'])
  );

DROP POLICY IF EXISTS "projects_update_admin_or_analyst" ON public.projects;
CREATE POLICY "projects_update_admin_or_analyst"
  ON public.projects FOR UPDATE
  TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['admin', 'security_analyst']))
  WITH CHECK (public.has_org_role(organization_id, ARRAY['admin', 'security_analyst']));

DROP POLICY IF EXISTS "projects_delete_admin_only" ON public.projects;
CREATE POLICY "projects_delete_admin_only"
  ON public.projects FOR DELETE
  TO authenticated
  USING (public.has_org_role(organization_id, ARRAY['admin']));

DROP POLICY IF EXISTS "vulnerabilities_select_org_members" ON public.vulnerabilities;
CREATE POLICY "vulnerabilities_select_org_members"
  ON public.vulnerabilities FOR SELECT
  TO authenticated
  USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS "vulnerabilities_insert_admin_or_analyst" ON public.vulnerabilities;
CREATE POLICY "vulnerabilities_insert_admin_or_analyst"
  ON public.vulnerabilities FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_org_role(organization_id, ARRAY['admin', 'security_analyst'])
  );

DROP POLICY IF EXISTS "vulnerabilities_update_org_roles" ON public.vulnerabilities;
CREATE POLICY "vulnerabilities_update_org_roles"
  ON public.vulnerabilities FOR UPDATE
  TO authenticated
  USING (
    public.has_org_role(organization_id, ARRAY['admin', 'security_analyst', 'developer'])
  )
  WITH CHECK (
    public.has_org_role(organization_id, ARRAY['admin', 'security_analyst', 'developer'])
  );

DROP POLICY IF EXISTS "vulnerabilities_delete_admin_or_analyst" ON public.vulnerabilities;
CREATE POLICY "vulnerabilities_delete_admin_or_analyst"
  ON public.vulnerabilities FOR DELETE
  TO authenticated
  USING (
    public.has_org_role(organization_id, ARRAY['admin', 'security_analyst'])
  );

-- 3. Ensure trigger & RPC functions set transaction-local internal_write GUC before inserting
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
  PERFORM set_config('patchpilot.internal_write', 'on', true);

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
  PERFORM set_config('patchpilot.internal_write', 'on', true);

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
  PERFORM set_config('patchpilot.internal_write', 'on', true);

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

CREATE OR REPLACE FUNCTION public.notify_on_vulnerability_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM set_config('patchpilot.internal_write', 'on', true);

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

  PERFORM set_config('patchpilot.internal_write', 'on', true);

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

  PERFORM set_config('patchpilot.internal_write', 'on', true);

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
