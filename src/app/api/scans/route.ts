import { NextResponse, type NextRequest } from "next/server";
import { enforceApiRateLimit, requireApiAuth } from "@/lib/security/http";
import { canRunScans } from "@/lib/security/rbac";
import { formatZodError } from "@/lib/validations/helpers";
import { startScanSchema } from "@/lib/validations/scan";
import { getAiReviewStatus } from "@/lib/scanner/ai-review";
import { MIGRATION_HINT, runScan, type ScanEvent } from "@/lib/scanner/run-scan";
import { checkScanQuota, SCAN_LIMIT } from "@/lib/scanner/scan-limits";
import type { ScanWithProject } from "@/types/database";

// Repository scans fetch files from GitHub, query OSV.dev and run an AI review: allow time.
export const maxDuration = 300;

function unwrapOne<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function GET(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;
  const { supabase, auth } = authResult;

  const projectId = request.nextUrl.searchParams.get("projectId")?.trim();

  let query = supabase
    .from("scans")
    .select("*, project:projects(id, name)")
    .eq("organization_id", auth.activeOrganization.id)
    .order("started_at", { ascending: false })
    .limit(30);
  if (projectId && /^[0-9a-f-]{36}$/i.test(projectId)) query = query.eq("project_id", projectId);

  const { data, error } = await query;
  if (error) {
    const missing = error.code === "42P01" || error.code === "PGRST205";
    return NextResponse.json(
      {
        scans: [],
        ai: await getAiReviewStatus(),
        migrationRequired: missing,
        error: missing ? MIGRATION_HINT : "Failed to load scan history.",
      },
      { status: missing ? 200 : 500 }
    );
  }

  const scans: ScanWithProject[] = (
    (data ?? []) as Array<ScanWithProject & { project: ScanWithProject["project"] | ScanWithProject["project"][] }>
  ).map((row) => ({ ...row, project: unwrapOne(row.project) }));

  return NextResponse.json({ scans, ai: await getAiReviewStatus(), migrationRequired: false });
}

export async function POST(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;
  const { supabase, auth } = authResult;

  if (!canRunScans(auth.role)) {
    return NextResponse.json(
      { error: "Only Admins and Security Analysts can run security scans." },
      { status: 403 }
    );
  }

  // Scans are expensive (GitHub + OSV + AI). First a cheap in-memory check
  // (catches rapid bursts on this server), then the real per-user limit,
  // counted from the database so it holds across every server instance.
  const rateLimit = enforceApiRateLimit(
    request,
    "scans-start",
    { limit: SCAN_LIMIT.maxScans, windowMs: SCAN_LIMIT.windowMs },
    auth.user.id
  );
  if (rateLimit.response) return rateLimit.response;

  const quota = await checkScanQuota(supabase, auth.user.id);
  if (!quota.allowed) {
    return NextResponse.json(
      { error: quota.error, retryAfterSeconds: quota.retryAfterSeconds },
      { status: quota.status, headers: { "Retry-After": String(quota.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = startScanSchema.safeParse(body);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    return NextResponse.json(
      { error: formatted.message, fieldErrors: formatted.fieldErrors },
      { status: 400 }
    );
  }
  const input = parsed.data;

  const { data: project } = await supabase
    .from("projects")
    .select("id, name, repository_url")
    .eq("id", input.project_id)
    .eq("organization_id", auth.activeOrganization.id)
    .maybeSingle<{ id: string; name: string; repository_url: string | null }>();

  if (!project) {
    return NextResponse.json(
      { error: "Selected project does not belong to the active organization." },
      { status: 404 }
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (event: ScanEvent | { type: "heartbeat" }) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          closed = true;
        }
      };
      // Keeps proxies from closing the connection during long AI analysis.
      const heartbeat = setInterval(() => send({ type: "heartbeat" }), 15_000);
      try {
        await runScan(
          supabase,
          auth,
          {
            project,
            mode: input.mode,
            runDependencies: input.run_dependencies,
            runAiReview: input.run_ai_review,
            snippet: input.snippet,
          },
          send
        );
      } catch (error) {
        console.error("[SCAN] unhandled", error);
        send({ type: "error", message: "The scan failed unexpectedly. Please try again." });
      } finally {
        clearInterval(heartbeat);
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // client already disconnected
          }
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      ...rateLimit.headers,
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
