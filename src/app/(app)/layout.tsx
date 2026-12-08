import { requirePageAuthContext } from "@/lib/auth/context";
import { AppShell } from "@/components/layout/app-shell";
import type { Notification } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { supabase, auth } = await requirePageAuthContext();

  const { data: notifications } = await supabase
    .from("notifications")
    .select("*")
    .eq("organization_id", auth.activeOrganization.id)
    .eq("user_id", auth.user.id)
    .order("created_at", { ascending: false })
    .limit(15);

  return (
    <AppShell
      auth={auth}
      initialNotifications={(notifications ?? []) as Notification[]}
    >
      {children}
    </AppShell>
  );
}
