
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type {
  AppRole,
  AuthContext,
  Organization,
  Profile,
  UserOrganizationMembership,
} from "@/types/database";

interface MembershipRow {
  role: AppRole;
  organization: Organization | Organization[] | null;
}

export async function resolveAuthContext(
  supabase: SupabaseClient
): Promise<AuthContext | null> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const [
    { data: profile, error: profileError },
    { data: membershipRows, error: membershipError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle<Profile>(),

    supabase
      .from("organization_members")
      .select("role, organization:organizations(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
  ]);

  if (profileError) {
  console.error("[AUTH] Profile query failed:", {
    code: profileError.code,
    message: profileError.message,
    details: profileError.details,
    hint: profileError.hint,
  });
}

if (membershipError) {
  console.error("[AUTH] Membership query failed:", {
    code: membershipError.code,
    message: membershipError.message,
    details: membershipError.details,
    hint: membershipError.hint,
  });
}

  console.log("[AUTH] Profile found:", !!profile);
  console.log("[AUTH] Membership rows:", membershipRows?.length ?? 0);

  if (!profile) {
    return null;
  }

  const memberships: UserOrganizationMembership[] = (
    (membershipRows ?? []) as MembershipRow[]
  )
    .map((row) => {
      const org = Array.isArray(row.organization)
        ? row.organization[0]
        : row.organization;

      if (!org) return null;

      return {
        organization: org,
        role: row.role,
      };
    })
    .filter(
      (item): item is UserOrganizationMembership => item !== null
    );

  if (memberships.length === 0) {
    return null;
  }

  const selected =
    memberships.find(
      (m) => m.organization.id === profile.active_organization_id
    ) ?? memberships[0];

  if (profile.active_organization_id !== selected.organization.id) {
    await supabase
      .from("profiles")
      .update({
        active_organization_id: selected.organization.id,
      })
      .eq("id", user.id);
  }

  return {
    user: {
      id: user.id,
      email: user.email ?? profile.email,
    },
    profile: {
      ...profile,
      active_organization_id: selected.organization.id,
    },
    activeOrganization: selected.organization,
    role: selected.role,
    memberships,
  };
}

export async function getAuthContext(): Promise<AuthContext | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  return resolveAuthContext(supabase);
}

export async function requirePageAuthContext(): Promise<{
  supabase: SupabaseClient;
  auth: AuthContext;
}> {
  if (!isSupabaseConfigured()) {
    redirect("/login?setup=missing");
  }

  const supabase = await createClient();
  const auth = await resolveAuthContext(supabase);

  if (!auth) {
    redirect("/login");
  }

  return { supabase, auth };
}
