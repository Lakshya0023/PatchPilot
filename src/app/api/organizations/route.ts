import { NextResponse, type NextRequest } from "next/server";
import { createOrganizationSchema } from "@/lib/validations/organization";
import { formatZodError } from "@/lib/validations/helpers";
import { enforceApiRateLimit, requireApiAuth } from "@/lib/security/http";
import { toSafeErrorMessage } from "@/lib/security/errors";

export async function POST(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  const rateLimit = enforceApiRateLimit(
    request,
    "orgs-create",
    { limit: 10, windowMs: 60_000 },
    auth.user.id
  );
  if (rateLimit.response) return rateLimit.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = createOrganizationSchema.safeParse(body);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    return NextResponse.json(
      { error: formatted.message, fieldErrors: formatted.fieldErrors },
      { status: 400 }
    );
  }

  const { data: orgId, error } = await supabase.rpc("create_organization", {
    p_name: parsed.data.name,
    p_description: parsed.data.description,
  });

  if (error || !orgId) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to create organization.") },
      { status: 400 }
    );
  }

  return NextResponse.json(
    { organizationId: orgId },
    { status: 201, headers: rateLimit.headers }
  );
}
