import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  addMemberSchema,
  updateMemberRoleSchema,
} from "@/lib/validations/organization";
import { formatZodError } from "@/lib/validations/helpers";
import {
  enforceApiRateLimit,
  isValidUuid,
  requireApiAuth,
} from "@/lib/security/http";
import { canManageMembers } from "@/lib/security/rbac";
import { toSafeErrorMessage } from "@/lib/security/errors";
import type { OrganizationMemberWithProfile } from "@/types/database";

const removeMemberSchema = z.object({
  userId: z.string().uuid("Invalid member user ID"),
});

export async function GET() {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  const { data, error } = await supabase
    .from("organization_members")
    .select(
      "*, profile:profiles!organization_members_user_id_fkey(id, email, full_name, avatar_url)"
    )
    .eq("organization_id", auth.activeOrganization.id)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to load organization members.") },
      { status: 500 }
    );
  }

  const members: OrganizationMemberWithProfile[] = (data ?? []).map((row) => ({
    ...row,
    profile: Array.isArray(row.profile) ? row.profile[0] : row.profile,
  }));

  return NextResponse.json({ members });
}

export async function POST(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  if (!canManageMembers(auth.role)) {
    return NextResponse.json(
      { error: "Only organization Admins can add team members." },
      { status: 403 }
    );
  }

  const rateLimit = enforceApiRateLimit(
    request,
    "members-add",
    { limit: 20, windowMs: 60_000 },
    auth.user.id
  );
  if (rateLimit.response) return rateLimit.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = addMemberSchema.safeParse(body);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    return NextResponse.json(
      { error: formatted.message, fieldErrors: formatted.fieldErrors },
      { status: 400 }
    );
  }

  const { data: memberId, error } = await supabase.rpc("add_organization_member", {
    p_organization_id: auth.activeOrganization.id,
    p_email: parsed.data.email,
    p_role: parsed.data.role,
  });

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to add organization member.") },
      { status: 400 }
    );
  }

  return NextResponse.json(
    { memberId },
    { status: 201, headers: rateLimit.headers }
  );
}

export async function PATCH(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  if (!canManageMembers(auth.role)) {
    return NextResponse.json(
      { error: "Only organization Admins can modify member roles." },
      { status: 403 }
    );
  }

  const rateLimit = enforceApiRateLimit(
    request,
    "members-role-update",
    { limit: 20, windowMs: 60_000 },
    auth.user.id
  );
  if (rateLimit.response) return rateLimit.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = updateMemberRoleSchema.safeParse(body);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    return NextResponse.json({ error: formatted.message }, { status: 400 });
  }

  if (parsed.data.userId === auth.user.id) {
    return NextResponse.json(
      { error: "Admins cannot modify their own role." },
      { status: 403 }
    );
  }

  const { error } = await supabase.rpc("update_organization_member_role", {
    p_organization_id: auth.activeOrganization.id,
    p_target_user_id: parsed.data.userId,
    p_new_role: parsed.data.role,
  });

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to update member role.") },
      { status: 400 }
    );
  }

  return NextResponse.json(
    { ok: true },
    { status: 200, headers: rateLimit.headers }
  );
}

export async function DELETE(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  if (!canManageMembers(auth.role)) {
    return NextResponse.json(
      { error: "Only organization Admins can remove members." },
      { status: 403 }
    );
  }

  const userIdParam = request.nextUrl.searchParams.get("userId");
  let targetUserId = userIdParam ?? "";

  if (!targetUserId) {
    try {
      const body = await request.json();
      const parsed = removeMemberSchema.safeParse(body);
      if (parsed.success) {
        targetUserId = parsed.data.userId;
      }
    } catch {
      // handled below
    }
  }

  if (!isValidUuid(targetUserId)) {
    return NextResponse.json(
      { error: "Valid userId is required." },
      { status: 400 }
    );
  }

  if (targetUserId === auth.user.id) {
    return NextResponse.json(
      { error: "Admins cannot remove themselves through member management." },
      { status: 403 }
    );
  }

  const { error } = await supabase.rpc("remove_organization_member", {
    p_organization_id: auth.activeOrganization.id,
    p_target_user_id: targetUserId,
  });

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to remove member.") },
      { status: 400 }
    );
  }

  return NextResponse.json({ removedUserId: targetUserId });
}
