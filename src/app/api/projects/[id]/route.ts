import { NextResponse, type NextRequest } from "next/server";
import { updateProjectSchema } from "@/lib/validations/project";
import { formatZodError } from "@/lib/validations/helpers";
import {
  enforceApiRateLimit,
  isValidUuid,
  requireApiAuth,
} from "@/lib/security/http";
import { canDeleteProject, canUpdateProject } from "@/lib/security/rbac";
import { toSafeErrorMessage } from "@/lib/security/errors";
import type { Project } from "@/types/database";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid project ID." }, { status: 400 });
  }

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  const { data: project, error } = await supabase
    .from("projects")
    .select("*, owner:profiles!projects_owner_id_fkey(id, full_name, email)")
    .eq("id", id)
    .eq("organization_id", auth.activeOrganization.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Unable to fetch project.") },
      { status: 500 }
    );
  }

  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  return NextResponse.json({ project });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid project ID." }, { status: 400 });
  }

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  if (!canUpdateProject(auth.role)) {
    return NextResponse.json(
      { error: "Only Admins and Security Analysts can update projects." },
      { status: 403 }
    );
  }

  const rateLimit = enforceApiRateLimit(
    request,
    "projects-update",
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

  const parsed = updateProjectSchema.safeParse(body);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    return NextResponse.json(
      { error: formatted.message, fieldErrors: formatted.fieldErrors },
      { status: 400 }
    );
  }

  const orgId = auth.activeOrganization.id;

  if (parsed.data.owner_id) {
    const { data: ownerMember } = await supabase
      .from("organization_members")
      .select("id")
      .eq("organization_id", orgId)
      .eq("user_id", parsed.data.owner_id)
      .maybeSingle();

    if (!ownerMember) {
      return NextResponse.json(
        { error: "Project owner must belong to the active organization." },
        { status: 400 }
      );
    }
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;
  if (parsed.data.status !== undefined) updates.status = parsed.data.status;
  if (parsed.data.environment !== undefined) updates.environment = parsed.data.environment;
  if (parsed.data.repository_url !== undefined) {
    updates.repository_url = parsed.data.repository_url || null;
  }
  if (parsed.data.owner_id !== undefined) updates.owner_id = parsed.data.owner_id;

  const { data: updated, error } = await supabase
    .from("projects")
    .update(updates)
    .eq("id", id)
    .eq("organization_id", orgId)
    .select("*")
    .maybeSingle<Project>();

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to update project.") },
      { status: 400 }
    );
  }

  if (!updated) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  return NextResponse.json(
    { project: updated },
    { status: 200, headers: rateLimit.headers }
  );
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid project ID." }, { status: 400 });
  }

  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  if (!canDeleteProject(auth.role)) {
    return NextResponse.json(
      { error: "Only organization Admins can delete projects." },
      { status: 403 }
    );
  }

  const rateLimit = enforceApiRateLimit(
    request,
    "projects-delete",
    { limit: 20, windowMs: 60_000 },
    auth.user.id
  );
  if (rateLimit.response) return rateLimit.response;

  const { data: deleted, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .eq("organization_id", auth.activeOrganization.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to delete project.") },
      { status: 400 }
    );
  }

  if (!deleted) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  return NextResponse.json(
    { deletedId: deleted.id },
    { status: 200, headers: rateLimit.headers }
  );
}
