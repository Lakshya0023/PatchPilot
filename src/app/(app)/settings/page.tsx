import type { Metadata } from "next";
import { requirePageAuthContext } from "@/lib/auth/context";
import { TeamSettingsView } from "@/components/settings/team-settings-view";
import type { OrganizationMemberWithProfile } from "@/types/database";

export const metadata: Metadata = {
  title: "Team & Settings",
};

export default async function SettingsPage() {
  const { supabase, auth } = await requirePageAuthContext();

  const { data: membersData } = await supabase
    .from("organization_members")
    .select(
      "*, profile:profiles!organization_members_user_id_fkey(id, email, full_name, avatar_url)"
    )
    .eq("organization_id", auth.activeOrganization.id)
    .order("created_at", { ascending: true });

  const members: OrganizationMemberWithProfile[] = (membersData ?? []).map(
    (row) => ({
      ...row,
      profile: Array.isArray(row.profile) ? row.profile[0] : row.profile,
    })
  );

  return (
    <TeamSettingsView
      key={auth.activeOrganization.id}
      organization={auth.activeOrganization}
      currentUserId={auth.user.id}
      currentRole={auth.role}
      initialMembers={members}
    />
  );
}
