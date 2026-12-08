import type { Metadata } from "next";
import { requirePageAuthContext } from "@/lib/auth/context";
import { VulnerabilitiesView } from "@/components/vulnerabilities/vulnerabilities-view";
import type {
  OrganizationMemberWithProfile,
  Project,
  Vulnerability,
  VulnerabilityWithRelations,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Vulnerabilities",
};

interface VulnerabilitiesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function unwrapOne<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export default async function VulnerabilitiesPage({
  searchParams,
}: VulnerabilitiesPageProps) {
  const params = await searchParams;
  const { supabase, auth } = await requirePageAuthContext();
  const orgId = auth.activeOrganization.id;

  const [{ data: vulnsData }, { data: projectsData }, { data: membersData }] =
    await Promise.all([
      supabase
        .from("vulnerabilities")
        .select(
          `
          *,
          project:projects(id, name, slug, environment),
          assignee:profiles!vulnerabilities_assigned_to_fkey(id, full_name, email),
          reporter:profiles!vulnerabilities_reported_by_fkey(id, full_name, email)
          `
        )
        .eq("organization_id", orgId)
        .order("discovered_at", { ascending: false }),
      supabase
        .from("projects")
        .select("id, name, environment, status")
        .eq("organization_id", orgId)
        .order("name", { ascending: true }),
      supabase
        .from("organization_members")
        .select(
          "*, profile:profiles!organization_members_user_id_fkey(id, email, full_name, avatar_url)"
        )
        .eq("organization_id", orgId)
        .order("created_at", { ascending: true }),
    ]);

  const vulnerabilities: VulnerabilityWithRelations[] = ((vulnsData ?? []) as Array<
    Vulnerability & {
      project:
        | VulnerabilityWithRelations["project"]
        | VulnerabilityWithRelations["project"][];
      assignee:
        | VulnerabilityWithRelations["assignee"]
        | VulnerabilityWithRelations["assignee"][];
      reporter:
        | VulnerabilityWithRelations["reporter"]
        | VulnerabilityWithRelations["reporter"][];
    }
  >).map((row) => ({
    ...row,
    cvss_score: Number(row.cvss_score),
    project: unwrapOne(row.project),
    assignee: unwrapOne(row.assignee),
    reporter: unwrapOne(row.reporter),
  }));

  const members: OrganizationMemberWithProfile[] = (membersData ?? []).map(
    (row) => ({
      ...row,
      profile: Array.isArray(row.profile) ? row.profile[0] : row.profile,
    })
  );

  const initialProjectFilter =
    typeof params.projectId === "string" ? params.projectId : "all";
  const initialHighlightId =
    typeof params.highlight === "string" ? params.highlight : undefined;

  return (
    <VulnerabilitiesView
      key={orgId}
      initialVulnerabilities={vulnerabilities}
      projects={
        (projectsData ?? []) as Array<
          Pick<Project, "id" | "name" | "environment" | "status">
        >
      }
      members={members}
      role={auth.role}
      initialProjectFilter={initialProjectFilter}
      initialHighlightId={initialHighlightId}
      openCreateOnMount={params.new === "1"}
    />
  );
}
