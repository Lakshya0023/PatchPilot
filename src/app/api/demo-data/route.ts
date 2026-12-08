import { NextResponse, type NextRequest } from "next/server";
import { enforceApiRateLimit, requireApiAuth } from "@/lib/security/http";
import { canPurgeDemoData } from "@/lib/security/rbac";
import { toSafeErrorMessage } from "@/lib/security/errors";
import { DEMO_REPOSITORY_PREFIX } from "@/lib/data/demo";

export async function GET() {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;
  const { supabase, auth } = authResult;

  const { count, error } = await supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", auth.activeOrganization.id)
    .like("repository_url", `${DEMO_REPOSITORY_PREFIX}%`);

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to check for demo data.") },
      { status: 500 }
    );
  }
  return NextResponse.json({ demoProjects: count ?? 0 });
}

/** Permanently removes demo projects (their vulnerabilities cascade) from the active workspace. */
export async function DELETE(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;
  const { supabase, auth } = authResult;

  if (!canPurgeDemoData(auth.role)) {
    return NextResponse.json(
      { error: "Only workspace Admins can remove demo data." },
      { status: 403 }
    );
  }

  const rateLimit = enforceApiRateLimit(
    request,
    "demo-data-purge",
    { limit: 5, windowMs: 10 * 60_000 },
    auth.user.id
  );
  if (rateLimit.response) return rateLimit.response;

  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("organization_id", auth.activeOrganization.id)
    .like("repository_url", `${DEMO_REPOSITORY_PREFIX}%`)
    .select("id");

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to remove demo data.") },
      { status: 400 }
    );
  }

  return NextResponse.json(
    { projectsRemoved: data?.length ?? 0 },
    { headers: rateLimit.headers }
  );
}
