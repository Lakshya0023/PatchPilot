import type { Metadata } from "next";
import { requirePageAuthContext } from "@/lib/auth/context";
import { getAiReviewStatus } from "@/lib/scanner/ai-review";
import { ScanConsole } from "@/components/scans/scan-console";
import type { Project, ScanWithProject } from "@/types/database";

export const metadata: Metadata = {
  title: "AI Scanner",
};

interface ScansPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ScansPage({ searchParams }: ScansPageProps) {
  const params = await searchParams;
  const { supabase, auth } = await requirePageAuthContext();
  const orgId = auth.activeOrganization.id;

  const [{ data: projectsData }, scansResult, aiStatus] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name, repository_url, environment, status")
      .eq("organization_id", orgId)
      .neq("status", "archived")
      .order("name", { ascending: true }),
    supabase
      .from("scans")
      .select("*, project:projects(id, name)")
      .eq("organization_id", orgId)
      .order("started_at", { ascending: false })
      .limit(30),
    getAiReviewStatus(),
  ]);

  const migrationRequired =
    !!scansResult.error &&
    (scansResult.error.code === "42P01" || scansResult.error.code === "PGRST205");

  const scans: ScanWithProject[] = (
    (scansResult.data ?? []) as Array<
      ScanWithProject & { project: ScanWithProject["project"] | ScanWithProject["project"][] }
    >
  ).map((row) => ({
    ...row,
    project: Array.isArray(row.project) ? (row.project[0] ?? null) : row.project,
  }));

  const initialProjectId =
    typeof params.projectId === "string" ? params.projectId : undefined;

  return (
    <ScanConsole
      key={orgId}
      projects={
        (projectsData ?? []) as Array<
          Pick<Project, "id" | "name" | "repository_url" | "environment" | "status">
        >
      }
      initialScans={scans}
      initialProjectId={initialProjectId}
      role={auth.role}
      aiStatus={aiStatus}
      migrationRequired={migrationRequired}
    />
  );
}
