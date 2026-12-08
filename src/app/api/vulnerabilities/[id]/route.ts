import { NextResponse, type NextRequest } from "next/server";
import {
  developerRemediationSchema,
  updateVulnerabilitySchema,
} from "@/lib/validations/vulnerability";
import { formatZodError } from "@/lib/validations/helpers";
import {
  enforceApiRateLimit,
  isValidUuid,
  requireApiAuth,
} from "@/lib/security/http";
import {
  canDeleteVulnerability,
  canEditFullVulnerability,
} from "@/lib/security/rbac";
import { toSafeErrorMessage } from "@/lib/security/errors";
import type { Vulnerability } from "@/types/database";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const DEVELOPER_ALLOWED_KEYS = new Set(["status", "remediation_notes"]);

export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json(
      { error: "Invalid vulnerability ID." },
      { status: 400 }
    );
  }

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  const { data: vulnerability, error } = await supabase
    .from("vulnerabilities")
    .select(
      `
      *,
      project:projects(id, name, slug, environment),
      assignee:profiles!vulnerabilities_assigned_to_fkey(id, full_name, email),
      reporter:profiles!vulnerabilities_reported_by_fkey(id, full_name, email)
      `
    )
    .eq("id", id)
    .eq("organization_id", auth.activeOrganization.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to load vulnerability.") },
      { status: 500 }
    );
  }

  if (!vulnerability) {
    return NextResponse.json(
      { error: "Vulnerability not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    vulnerability: {
      ...vulnerability,
      cvss_score: Number(vulnerability.cvss_score),
    },
  });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json(
      { error: "Invalid vulnerability ID." },
      { status: 400 }
    );
  }

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;

  const rateLimit = enforceApiRateLimit(
    request,
    "vulnerabilities-update",
    { limit: 90, windowMs: 60_000 },
    auth.user.id
  );
  if (rateLimit.response) return rateLimit.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request object." }, { status: 400 });
  }

  const orgId = auth.activeOrganization.id;
  let updates: Record<string, unknown> = {};

  if (!canEditFullVulnerability(auth.role)) {
    // Developers may only update status and remediation_notes
    const rawKeys = Object.keys(body as Record<string, unknown>);
    const unauthorizedKeys = rawKeys.filter((k) => !DEVELOPER_ALLOWED_KEYS.has(k));
    if (unauthorizedKeys.length > 0) {
      return NextResponse.json(
        {
          error:
            "Developers may only update vulnerability remediation status and notes.",
        },
        { status: 403 }
      );
    }

    const devParsed = developerRemediationSchema.safeParse(body);
    if (!devParsed.success) {
      const formatted = formatZodError(devParsed.error);
      return NextResponse.json(
        { error: formatted.message, fieldErrors: formatted.fieldErrors },
        { status: 400 }
      );
    }

    updates = {
      status: devParsed.data.status,
      remediation_notes: devParsed.data.remediation_notes,
    };
  } else {
    const parsed = updateVulnerabilitySchema.safeParse(body);
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      return NextResponse.json(
        { error: formatted.message, fieldErrors: formatted.fieldErrors },
        { status: 400 }
      );
    }

    if (parsed.data.project_id) {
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
    }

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

    const d = parsed.data;
    if (d.project_id !== undefined) updates.project_id = d.project_id;
    if (d.title !== undefined) updates.title = d.title;
    if (d.description !== undefined) updates.description = d.description;
    if (d.severity !== undefined) updates.severity = d.severity;
    if (d.cvss_score !== undefined) updates.cvss_score = d.cvss_score;
    if (d.cvss_vector !== undefined) updates.cvss_vector = d.cvss_vector || null;
    if (d.cwe_id !== undefined) {
      updates.cwe_id = d.cwe_id ? d.cwe_id.toUpperCase() : null;
    }
    if (d.status !== undefined) updates.status = d.status;
    if (d.affected_component !== undefined) {
      updates.affected_component = d.affected_component;
    }
    if (d.assigned_to !== undefined) updates.assigned_to = d.assigned_to;
    if (d.remediation_notes !== undefined) {
      updates.remediation_notes = d.remediation_notes;
    }
  }

  const { data: updated, error } = await supabase
    .from("vulnerabilities")
    .update(updates)
    .eq("id", id)
    .eq("organization_id", orgId)
    .select("*")
    .maybeSingle<Vulnerability>();

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to update vulnerability.") },
      { status: 400 }
    );
  }

  if (!updated) {
    return NextResponse.json(
      { error: "Vulnerability not found." },
      { status: 404 }
    );
  }

  return NextResponse.json(
    { vulnerability: { ...updated, cvss_score: Number(updated.cvss_score) } },
    { status: 200, headers: rateLimit.headers }
  );
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json(
      { error: "Invalid vulnerability ID." },
      { status: 400 }
    );
  }

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  if (!canDeleteVulnerability(auth.role)) {
    return NextResponse.json(
      {
        error: "Only Admins and Security Analysts can delete vulnerabilities.",
      },
      { status: 403 }
    );
  }

  const rateLimit = enforceApiRateLimit(
    request,
    "vulnerabilities-delete",
    { limit: 30, windowMs: 60_000 },
    auth.user.id
  );
  if (rateLimit.response) return rateLimit.response;

  const { data: deleted, error } = await supabase
    .from("vulnerabilities")
    .delete()
    .eq("id", id)
    .eq("organization_id", auth.activeOrganization.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to delete vulnerability.") },
      { status: 400 }
    );
  }

  if (!deleted) {
    return NextResponse.json(
      { error: "Vulnerability not found." },
      { status: 404 }
    );
  }

  return NextResponse.json(
    { deletedId: deleted.id },
    { status: 200, headers: rateLimit.headers }
  );
}
