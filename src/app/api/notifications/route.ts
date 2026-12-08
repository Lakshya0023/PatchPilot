import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/security/http";
import { toSafeErrorMessage } from "@/lib/security/errors";

const markNotificationsSchema = z.union([
  z.object({ markAll: z.literal(true) }),
  z.object({ id: z.string().uuid() }),
]);

export async function GET() {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  const { supabase, auth } = authResult;
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("organization_id", auth.activeOrganization.id)
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to load notifications.") },
      { status: 500 }
    );
  }

  return NextResponse.json({ notifications: data ?? [] });
}

export async function PATCH(request: NextRequest) {
  const authResult = await requireApiAuth();
  if (!authResult.ok) return authResult.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = markNotificationsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid notification payload." }, { status: 400 });
  }

  const { supabase, auth } = authResult;
  let query = supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", auth.user.id)
    .eq("organization_id", auth.activeOrganization.id);

  if ("id" in parsed.data) {
    query = query.eq("id", parsed.data.id);
  } else {
    query = query.eq("is_read", false);
  }

  const { error } = await query;
  if (error) {
    return NextResponse.json(
      { error: toSafeErrorMessage(error, "Failed to update notifications.") },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true });
}
