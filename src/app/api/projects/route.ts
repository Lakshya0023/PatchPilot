import { NextResponse, type NextRequest } from "next/server";
import { createProjectSchema } from "@/lib/validations/project";
import { formatZodError } from "@/lib/validations/helpers";
import { enforceApiRateLimit, requireApiAuth } from "@/lib/security/http";
import { canCreateProject } from "@/lib/security/rbac";
import { toSafeErrorMessage } from "@/lib/security/errors";
import { slugify } from "@/lib/utils";
import type { Project, ProjectWithDetails, Vulnerability } from "@/types/database";

export async function GET(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  const orgId = auth.activeOrganization.id;
  const search = request.nextUrl.searchParams.get("search")?.trim().toLowerCase() ?? "";
  const statusFilter = request.nextUrl.searchParams.get("status")?.trim() ?? "";

  let query = supabase
    .from("projects")
    .select(
      "*, owner:profiles!projects_owner_id_fkey(id, full_name, email)"
    )
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false });

  if (statusFilter && statusFilter !== "all") {
    query = query.eq("status", statusFilter);
  }

  const [{ data: projects, error: projError }, { data: vulns, error: vulnError }] =
    await Promise.all([
      query,
      supabase
        .from("vulnerabilities")
        .select("id, project_id, severity, status")
        .eq("organization_id", orgId),
    ]);

  if (projError || vulnError) {
    return NextResponse.json(
      { error: toSafeErrorMessage(projError ?? vulnError, "Failed to load projects.") },
      { status: 500 }
    );
  }

  const vulnRows = (vulns ?? []) as Pick<
    Vulnerability,
    "id" | "project_id" | "severity" | "status"
  >[];

  const countsMap = new Map<
    string,
    { total: number; critical: number; high: number; open: number; resolved: number }
  >();

  for (const v of vulnRows) {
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
    if (["open", "in_progress", "in_review"].includes(v.status)) {
      entry.open += 1;
    }
    countsMap.set(v.project_id, entry);
  }

  const enriched: ProjectWithDetails[] = ((projects ?? []) as Array<
    Project & { owner: { id: string; full_name: string; email: string } | null }
  >)
    .map((p) => ({
      ...p,
      owner: Array.isArray(p.owner) ? (p.owner[0] ?? null) : p.owner,
      vulnerability_counts: countsMap.get(p.id) ?? {
        total: 0,
        critical: 0,
        high: 0,
        open: 0,
        resolved: 0,
      },
    }))
    .filter((p) => {
      if (!search) return true;
      return (
        p.name.toLowerCase().includes(search) ||
        p.description.toLowerCase().includes(search) ||
        p.environment.toLowerCase().includes(search)
      );
    });

  return NextResponse.json({ projects: enriched });
}

export async function POST(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  if (!canCreateProject(auth.role)) {
    return NextResponse.json(
      { error: "Only Admins and Security Analysts can create projects." },
      { status: 403 }
    );
  }

  const rateLimit = enforceApiRateLimit(
    request,
    "projects-create",
    { limit: 30, windowMs: 60_000 },
    auth.user.id
  );
  if (rateLimit.response) return rateLimit.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = createProjectSchema.safeParse(body);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    return NextResponse.json(
      { error: formatted.message, fieldErrors: formatted.fieldErrors },
      { status: 400 }
    );
  }

  const orgId = auth.activeOrganization.id;
  const ownerId = parsed.data.owner_id ?? auth.user.id;

  // Verify owner belongs to the same organization
  if (ownerId) {
    const { data: ownerMember } = await supabase
      .from("organization_members")
      .select("id")
      .eq("organization_id", orgId)
      .eq("user_id", ownerId)
      .maybeSingle();

    if (!ownerMember) {
      return NextResponse.json(
        { error: "Selected project owner must belong to the active organization." },
        { status: 400 }
      );
    }
  }

  const baseSlug = slugify(parsed.data.name).slice(0, 48);
  const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

  const { data: created, error } = await supabase
    .from("projects")
    .insert({
      organization_id: orgId,
      name: parsed.data.name,
      slug: uniqueSlug,
      description: parsed.data.description,
      status: parsed.data.status,
      environment: parsed.data.environment,
      repository_url: parsed.data.repository_url || null,
      owner_id: ownerId,
      created_by: auth.user.id,
    })
    .select("*")
    .single<Project>();

  if (error || !created) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to create project.") },
      { status: 400 }
    );
  }

  return NextResponse.json(
    { project: created },
    { status: 201, headers: rateLimit.headers }
  );
}
