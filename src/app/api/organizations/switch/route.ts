import { NextResponse, type NextRequest } from "next/server";
import { switchOrganizationSchema } from "@/lib/validations/organization";
import { formatZodError } from "@/lib/validations/helpers";
import { requireApiAuth } from "@/lib/security/http";
import { toSafeErrorMessage } from "@/lib/security/errors";

export async function POST(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = switchOrganizationSchema.safeParse(body);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    return NextResponse.json({ error: formatted.message }, { status: 400 });
  }

  const { supabase, auth } = authResult;
  const isMember = auth.memberships.some(
    (m) => m.organization.id === parsed.data.organizationId
  );

  if (!isMember) {
    return NextResponse.json(
      { error: "You are not a member of the requested organization." },
      { status: 403 }
    );
  }

  const { error } = await supabase
    .from("profiles")
    .update({ active_organization_id: parsed.data.organizationId })
    .eq("id", auth.user.id);

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Unable to switch organization.") },
      { status: 400 }
    );
  }

  return NextResponse.json({ activeOrganizationId: parsed.data.organizationId });
}
