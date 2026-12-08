-- ============================================================================
-- PatchPilot: allow accounts and workspaces to be deleted
-- ============================================================================
-- Before this migration nothing could be deleted:
--   * Deleting a user (Supabase dashboard "Delete user") cascades to their
--     organization_members rows, and the "keep at least one admin" guard
--     refused to remove the last admin, so the whole delete failed.
--   * Deleting an organization cascades to its projects / vulnerabilities /
--     members, whose audit triggers then tried to write audit_logs rows for an
--     organization that no longer exists (foreign key error).
--
-- After this migration:
--   * Removing the last admin through the app is still refused, exactly as before.
--   * Deleting an organization removes everything in it.
--   * Deleting a user removes their memberships. A workspace where they were the
--     only member is deleted with them. If they were the last admin of a
--     workspace that still has other members, the delete is refused with a clear
--     message (make someone else admin first), so no workspace is left without
--     an admin.
-- Safe to run more than once.
-- ============================================================================

-- 1. Membership guard: only skip the last-admin rule while the account or the
--    whole workspace is itself being deleted.
CREATE OR REPLACE FUNCTION public.guard_organization_member_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_remaining_admins integer;
  v_org_exists boolean;
  v_profile_exists boolean;
  v_other_members integer;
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
      -- During a cascade the parent row is already gone.
      SELECT EXISTS (SELECT 1 FROM public.organizations WHERE id = OLD.organization_id)
        INTO v_org_exists;
      SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = OLD.user_id)
        INTO v_profile_exists;

      -- The whole workspace is being deleted: nothing left to protect.
      IF NOT v_org_exists THEN
        RETURN OLD;
      END IF;

      SELECT count(*) INTO v_remaining_admins
      FROM public.organization_members
      WHERE organization_id = OLD.organization_id
        AND role = 'admin'
        AND id <> OLD.id;

      IF v_remaining_admins = 0 THEN
        IF NOT v_profile_exists THEN
          -- The account is being deleted. Allowed only if nobody else is left
          -- in this workspace (it is then removed by cleanup_orphaned_workspace).
          SELECT count(*) INTO v_other_members
          FROM public.organization_members
          WHERE organization_id = OLD.organization_id
            AND id <> OLD.id;

          IF v_other_members > 0 THEN
            RAISE EXCEPTION 'This account is the last admin of a workspace that has other members. Make another member an admin first, then delete the account.';
          END IF;
          RETURN OLD;
        END IF;

        RAISE EXCEPTION 'Cannot remove the last admin from an organization';
      END IF;
    END IF;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

-- 2. When an account's deletion leaves a workspace with no members at all,
--    delete that workspace and everything in it (nobody could ever reach it again).
CREATE OR REPLACE FUNCTION public.cleanup_orphaned_workspace()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = OLD.user_id)
     AND NOT EXISTS (
       SELECT 1 FROM public.organization_members WHERE organization_id = OLD.organization_id
     )
  THEN
    DELETE FROM public.organizations WHERE id = OLD.organization_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_cleanup_orphaned_workspace ON public.organization_members;
CREATE TRIGGER trg_cleanup_orphaned_workspace
  AFTER DELETE ON public.organization_members
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_orphaned_workspace();

-- 3. Audit log and notification rows for a workspace that is being deleted have
--    nowhere to go (they would be deleted with it anyway): skip them instead of
--    failing the whole delete with a foreign key error.
CREATE OR REPLACE FUNCTION public.skip_rows_for_deleted_organization()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.organization_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.organizations WHERE id = NEW.organization_id)
  THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_skip_deleted_org ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_skip_deleted_org
  BEFORE INSERT ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.skip_rows_for_deleted_organization();

DROP TRIGGER IF EXISTS trg_notifications_skip_deleted_org ON public.notifications;
CREATE TRIGGER trg_notifications_skip_deleted_org
  BEFORE INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.skip_rows_for_deleted_organization();
