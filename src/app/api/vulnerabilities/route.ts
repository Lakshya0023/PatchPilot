import { NextResponse, type NextRequest } from "next/server";
import { createVulnerabilitySchema } from "@/lib/validations/vulnerability";
import { formatZodError } from "@/lib/validations/helpers";
import {
  enforceApiRateLimit,
  isValidUuid,
  requireApiAuth,
} from "@/lib/security/http";
import { canCreateVulnerability } from "@/lib/security/rbac";
import { toSafeErrorMessage } from "@/lib/security/errors";
import type { Vulnerability, VulnerabilityWithRelations } from "@/types/database";

function unwrapOne<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function GET(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  const orgId = auth.activeOrganization.id;
  const params = request.nextUrl.searchParams;

  const search = params.get("search")?.trim().toLowerCase() ?? "";
  const severity = params.get("severity")?.trim() ?? "";
  const status = params.get("status")?.trim() ?? "";
  const projectId = params.get("projectId")?.trim() ?? "";

  if (projectId && projectId !== "all" && !isValidUuid(projectId)) {
    return NextResponse.json(
      { error: "Invalid project filter identifier." },
      { status: 400 }
    );
  }

  let query = supabase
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
    .order("discovered_at", { ascending: false });

  if (severity && severity !== "all") {
    query = query.eq("severity", severity);
  }
  if (status && status !== "all") {
    query = query.eq("status", status);
  }
  if (projectId && projectId !== "all") {
    query = query.eq("project_id", projectId);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to load vulnerabilities.") },
      { status: 500 }
    );
  }

  const normalized: VulnerabilityWithRelations[] = ((data ?? []) as Array<
    Vulnerability & {
      project: VulnerabilityWithRelations["project"] | VulnerabilityWithRelations["project"][];
      assignee: VulnerabilityWithRelations["assignee"] | VulnerabilityWithRelations["assignee"][];
      reporter: VulnerabilityWithRelations["reporter"] | VulnerabilityWithRelations["reporter"][];
    }
  >)
    .map((row) => ({
      ...row,
      cvss_score: Number(row.cvss_score),
      project: unwrapOne(row.project),
      assignee: unwrapOne(row.assignee),
      reporter: unwrapOne(row.reporter),
    }))
    .filter((v) => {
      if (!search) return true;
      return (
        v.title.toLowerCase().includes(search) ||
        v.description.toLowerCase().includes(search) ||
        v.affected_component.toLowerCase().includes(search) ||
        (v.cwe_id?.toLowerCase().includes(search) ?? false) ||
        (v.project?.name.toLowerCase().includes(search) ?? false)
      );
    });

  return NextResponse.json({ vulnerabilities: normalized });
}

export async function POST(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  if (!canCreateVulnerability(auth.role)) {
    return NextResponse.json(
      {
        error:
          "Only Admins and Security Analysts can register new vulnerabilities.",
      },
      { status: 403 }
    );
  }

  const rateLimit = enforceApiRateLimit(
    request,
    "vulnerabilities-create",
    { limit: 60, windowMs: 60_000 },
    auth.user.id
  );
  if (rateLimit.response) return rateLimit.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = createVulnerabilitySchema.safeParse(body);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    return NextResponse.json(
      { error: formatted.message, fieldErrors: formatted.fieldErrors },
      { status: 400 }
    );
  }

  const orgId = auth.activeOrganization.id;

  // Verify parent project belongs to the active organization (prevent cross-tenant IDOR)
  const { data: targetProject } = await supabase
    .from("projects")
    .select("id")
    .eq("id", parsed.data.project_id)
    .eq("organization_id", orgId)
    .maybeSingle();

  if (!targetProject) {
    return NextResponse.json(
      { error: "Selected project does not belong to the active organization." },
      { status: 400 }
    );
  }

  // Verify assignee (if specified) belongs to the active organization
  if (parsed.data.assigned_to) {
    const { data: assigneeMember } = await supabase
      .from("organization_members")
      .select("id")
      .eq("organization_id", orgId)
      .eq("user_id", parsed.data.assigned_to)
      .maybeSingle();

    if (!assigneeMember) {
      return NextResponse.json(
        { error: "Assigned developer must belong to the active organization." },
        { status: 400 }
      );
    }
  }

  const { data: created, error } = await supabase
    .from("vulnerabilities")
    .insert({
      organization_id: orgId,
      project_id: parsed.data.project_id,
      title: parsed.data.title,
      description: parsed.data.description,
      severity: parsed.data.severity,
      cvss_score: parsed.data.cvss_score,
      cvss_vector: parsed.data.cvss_vector || null,
      cwe_id: parsed.data.cwe_id ? parsed.data.cwe_id.toUpperCase() : null,
      status: parsed.data.status,
      affected_component: parsed.data.affected_component,
      assigned_to: parsed.data.assigned_to ?? null,
      reported_by: auth.user.id,
      discovered_at: parsed.data.discovered_at ?? new Date().toISOString(),
      remediation_notes: parsed.data.remediation_notes,
    })
    .select("*")
    .single<Vulnerability>();

  if (error || !created) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to create vulnerability.") },
      { status: 400 }
    );
  }

  return NextResponse.json(
    { vulnerability: { ...created, cvss_score: Number(created.cvss_score) } },
    { status: 201, headers: rateLimit.headers }
  );
}
