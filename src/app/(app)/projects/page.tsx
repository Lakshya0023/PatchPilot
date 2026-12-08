import type { Metadata } from "next";
import { requirePageAuthContext } from "@/lib/auth/context";
import { ProjectsView } from "@/components/projects/projects-view";
import type {
  OrganizationMemberWithProfile,
  Project,
  ProjectWithDetails,
  Vulnerability,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Projects",
};

interface ProjectsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ProjectsPage({ searchParams }: ProjectsPageProps) {
  const params = await searchParams;
  const { supabase, auth } = await requirePageAuthContext();
  const orgId = auth.activeOrganization.id;

  const [{ data: projectsData }, { data: vulnsData }, { data: membersData }] =
    await Promise.all([
      supabase
        .from("projects")
        .select("*, owner:profiles!projects_owner_id_fkey(id, full_name, email)")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false }),
      supabase
        .from("vulnerabilities")
        .select("id, project_id, severity, status")
        .eq("organization_id", orgId),
      supabase
        .from("organization_members")
        .select(
          "*, profile:profiles!organization_members_user_id_fkey(id, email, full_name, avatar_url)"
        )
        .eq("organization_id", orgId)
        .order("created_at", { ascending: true }),
    ]);

  const countsMap = new Map<
    string,
    { total: number; critical: number; high: number; open: number; resolved: number }
  >();

  for (const v of (vulnsData ?? []) as Pick<
    Vulnerability,
    "id" | "project_id" | "severity" | "status"
  >[]) {
    const entry = countsMap.get(v.project_id) ?? {
      total: 0,
      critical: 0,
      high: 0,
      open: 0,
      resolved: 0,
    };
    entry.total += 1;
    if (v.severity === "critical") entry.critical += 1;
    if (v.severity === "high") entry.high += 1;
    if (v.status === "resolved") entry.resolved += 1;
    if (["open", "in_progress", "in_review"].includes(v.status)) entry.open += 1;
    countsMap.set(v.project_id, entry);
  }

  const projects: ProjectWithDetails[] = ((projectsData ?? []) as Array<
    Project & {
      owner:
        | { id: string; full_name: string; email: string }
        | Array<{ id: string; full_name: string; email: string }>
        | null;
    }
  >).map((p) => ({
    ...p,
    owner: Array.isArray(p.owner) ? (p.owner[0] ?? null) : p.owner,
    vulnerability_counts: countsMap.get(p.id) ?? {
      total: 0,
      critical: 0,
      high: 0,
      open: 0,
      resolved: 0,
    },
  }));

  const members: OrganizationMemberWithProfile[] = (membersData ?? []).map(
    (row) => ({
      ...row,
      profile: Array.isArray(row.profile) ? row.profile[0] : row.profile,
    })
  );

  return (
    <ProjectsView
      key={orgId}
      initialProjects={projects}
      members={members}
      role={auth.role}
      currentUserId={auth.user.id}
      openCreateOnMount={params.new === "1"}
    />
  );
}
