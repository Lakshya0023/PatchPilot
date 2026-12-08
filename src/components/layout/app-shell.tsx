"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Building2,
  Check,
  ChevronsUpDown,
  FolderGit2,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Plus,
  ScrollText,
  Settings,
  Radar,
  ShieldAlert,
  User as UserIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { canViewAuditLogs, ROLE_LABELS } from "@/lib/security/rbac";
import { cn, formatRelativeTime, ROLE_BADGE_META } from "@/lib/utils";
import type { AuthContext, Notification } from "@/types/database";
import { BrandLogo } from "@/components/layout/brand-logo";
import { HomeLink } from "@/components/layout/home-link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface AppShellProps {
  auth: AuthContext;
  initialNotifications: Notification[];
  children: React.ReactNode;
}

export function AppShell({
  auth,
  initialNotifications,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [markedReadOrgIds, setMarkedReadOrgIds] = React.useState<string[]>([]);
  const [createOrgOpen, setCreateOrgOpen] = React.useState(false);
  const [newOrgName, setNewOrgName] = React.useState("");
  const [newOrgDesc, setNewOrgDesc] = React.useState("");
  const [isCreatingOrg, setIsCreatingOrg] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);

  const notifications = React.useMemo(
    () =>
      markedReadOrgIds.includes(auth.activeOrganization.id)
        ? initialNotifications.map((n) => ({ ...n, is_read: true }))
        : initialNotifications,
    [initialNotifications, markedReadOrgIds, auth.activeOrganization.id]
  );

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const navItems = [
    {
      href: "/dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      restricted: false,
    },
    {
      href: "/projects",
      label: "Projects",
      icon: FolderGit2,
      restricted: false,
    },
    {
      href: "/vulnerabilities",
      label: "Vulnerabilities",
      icon: ShieldAlert,
      restricted: false,
    },
    {
      href: "/scans",
      label: "AI Scanner",
      icon: Radar,
      restricted: false,
    },
    {
      href: "/analytics",
      label: "Risk Analytics",
      icon: BarChart3,
      restricted: false,
    },
    {
      href: "/audit-logs",
      label: "Audit Logs",
      icon: ScrollText,
      restricted: !canViewAuditLogs(auth.role),
    },
    {
      href: "/settings",
      label: "Team & Settings",
      icon: Settings,
      restricted: false,
    },
  ];

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "auth.logout" }),
      }).catch(() => undefined);

      const supabase = createClient();
      await supabase.auth.signOut();
      toast.success("Signed out securely");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Failed to sign out");
      setIsLoggingOut(false);
    }
  }

  async function handleSwitchOrg(organizationId: string) {
    if (organizationId === auth.activeOrganization.id) return;
    try {
      const res = await fetch("/api/organizations/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error ?? "Failed to switch organization");
        return;
      }
      toast.success("Switched organization workspace");
      router.refresh();
    } catch {
      toast.error("Network error while switching organization");
    }
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    if (newOrgName.trim().length < 2) {
      toast.error("Organization name must be at least 2 characters");
      return;
    }
    setIsCreatingOrg(true);
    try {
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newOrgName.trim(),
          description: newOrgDesc.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Failed to create organization");
        setIsCreatingOrg(false);
        return;
      }
      toast.success(`Created workspace "${newOrgName.trim()}"`);
      setNewOrgName("");
      setNewOrgDesc("");
      setCreateOrgOpen(false);
      setIsCreatingOrg(false);
      router.refresh();
    } catch {
      toast.error("Unable to create organization");
      setIsCreatingOrg(false);
    }
  }

  async function handleMarkAllRead() {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      if (res.ok) {
        setMarkedReadOrgIds((prev) =>
          prev.includes(auth.activeOrganization.id)
            ? prev
            : [...prev, auth.activeOrganization.id]
        );
        router.refresh();
      }
    } catch {
      // silent non-blocking notification failure
    }
  }

  const roleMeta = ROLE_BADGE_META[auth.role];

  const SidebarContent = (
    <div className="glass glass-rim relative flex h-full flex-col justify-between overflow-y-auto rounded-[28px] px-3.5 py-5">
      <div className="space-y-5">
        <div className="flex items-center justify-between px-2">
          <HomeLink onClick={() => setMobileNavOpen(false)}>
            <BrandLogo size="sm" showTagline />
          </HomeLink>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Organization Switcher */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="group flex w-full items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-3 py-2.5 text-left transition-all duration-300 hover:border-line hover:bg-hover cursor-pointer"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="chip-3d flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-hover text-ink">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">
                    {auth.activeOrganization.name}
                  </p>
                  <p className="truncate text-[10px] font-mono text-muted">
                    {ROLE_LABELS[auth.role]}
                  </p>
                </div>
              </div>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted transition-colors group-hover:text-ink" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-60">
            <DropdownMenuLabel>Organizations</DropdownMenuLabel>
            {auth.memberships.map((m) => {
              const active = m.organization.id === auth.activeOrganization.id;
              return (
                <DropdownMenuItem
                  key={m.organization.id}
                  onSelect={() => void handleSwitchOrg(m.organization.id)}
                  className="justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-ink">
                      {m.organization.name}
                    </p>
                    <p className="text-[10px] text-muted">
                      {ROLE_LABELS[m.role]}
                    </p>
                  </div>
                  {active && <Check className="h-3.5 w-3.5 text-accent" />}
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setCreateOrgOpen(true)}>
              <Plus className="h-3.5 w-3.5 text-ink" />
              New Organization
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Primary Navigation */}
        <nav className="space-y-1.5" aria-label="Main navigation">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "group relative flex items-center justify-between rounded-2xl px-3 py-2.5 text-[13px] font-medium transition-all duration-300 ease-[cubic-bezier(0.22,1.2,0.36,1)]",
                  isActive
                    ? "bg-hover text-ink border border-line"
                    : "text-muted hover:translate-x-0.5 hover:bg-hover hover:text-ink border border-transparent"
                )}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute -left-[7px] top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-accent"
                  />
                )}
                <span className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-xl transition-all duration-300",
                      isActive
                        ? "chip-3d text-accent"
                        : "text-muted group-hover:text-ink"
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                  </span>
                  {item.label}
                </span>
                {item.restricted && (
                  <Lock
                    className="h-3 w-3 text-muted"
                    aria-label="Restricted role"
                  />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Security Role Status Card */}
      <div className="mt-6 rounded-2xl border border-line bg-surface p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted">
            Active RBAC Role
          </span>
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium",
              roleMeta.badgeClass
            )}
          >
            {roleMeta.label}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-2.5">
          <Avatar name={auth.profile.full_name} />
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-ink">
              {auth.profile.full_name}
            </p>
            <p className="truncate text-[11px] text-muted">
              {auth.profile.email}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen text-ink">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-3 lg:left-3 lg:z-30 lg:block lg:w-64">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/40 animate-overlay-in"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] p-3 animate-pop-in">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[17.5rem]">
        <header className="glass glass-rim sticky top-3 z-20 mx-3 mt-3 flex h-16 items-center justify-between rounded-[22px] px-3 sm:mx-6 sm:px-4 lg:ml-8 lg:mr-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-hover hover:text-ink lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-[13px] text-muted min-w-0 pl-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-hover px-2.5 py-1 text-[11px] font-medium text-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-ink" />
                <span className="truncate max-w-[14rem]">
                  {auth.activeOrganization.name}
                </span>
              </span>
              <span className="text-muted">/</span>
              <span className="capitalize font-medium text-ink truncate">
                {pathname.split("/")[1]?.replace("-", " ") || "dashboard"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Notifications Bell */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="relative"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4 text-ink" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-hover" />
                      <span className="relative flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-ink px-1 text-[10px] font-bold text-on-primary">
                        {unreadCount}
                      </span>
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-sm font-semibold text-ink">
                    Security Alerts
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleMarkAllRead()}
                      className="rounded-full px-2 py-0.5 text-[11px] font-medium text-ink transition-colors hover:bg-hover hover:text-ink cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <DropdownMenuSeparator />
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs leading-relaxed text-muted">
                    No notifications yet. High/Critical alerts and assignments
                    appear here automatically.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto space-y-1">
                    {notifications.slice(0, 8).map((n) => (
                      <DropdownMenuItem
                        key={n.id}
                        onSelect={() => {
                          if (n.link) router.push(n.link);
                        }}
                        className={cn(
                          "flex-col items-start gap-1 py-2",
                          !n.is_read && "bg-hover"
                        )}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="font-medium text-ink truncate">
                            {n.title}
                          </span>
                          <span className="text-[10px] text-muted shrink-0">
                            {formatRelativeTime(n.created_at)}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted line-clamp-2">
                          {n.message}
                        </p>
                      </DropdownMenuItem>
                    ))}
                  </div>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* User Profile & Logout Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-1 text-left transition-all duration-300 hover:border-line hover:bg-hover sm:pr-3.5 cursor-pointer"
                >
                  <Avatar name={auth.profile.full_name} />
                  <span className="hidden text-[13px] font-medium text-ink sm:inline">
                    {auth.profile.full_name}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="truncate text-xs font-medium text-ink">
                    {auth.profile.full_name}
                  </p>
                  <p className="truncate text-[11px] font-normal text-muted">
                    {auth.profile.email}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => router.push("/settings")}>
                  <UserIcon className="h-3.5 w-3.5 text-muted" />
                  Team &amp; Role Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => void handleLogout()}
                  disabled={isLoggingOut}
                  className="text-ink focus:bg-hover focus:text-ink"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {isLoggingOut ? "Signing out..." : "Sign out"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          <div key={pathname} className="animate-fade-up">
            {children}
          </div>
        </main>
      </div>

      {/* Create New Organization Dialog */}
      <Dialog open={createOrgOpen} onOpenChange={setCreateOrgOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Organization Workspace</DialogTitle>
            <DialogDescription>
              Provision a new tenant-isolated organization boundary with you as
              Admin.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateOrg} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-org-name">Organization name</Label>
              <Input
                id="new-org-name"
                placeholder="CloudSec Platform Team"
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-org-desc">Description</Label>
              <Textarea
                id="new-org-desc"
                placeholder="Scope, compliance boundary, or business unit..."
                value={newOrgDesc}
                onChange={(e) => setNewOrgDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOrgOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isCreatingOrg}>
                {isCreatingOrg ? "Creating..." : "Create Organization"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?";
  return (
    <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-conic p-[1.5px]">
      <span className="flex h-full w-full items-center justify-center rounded-full bg-ink text-[11px] font-semibold text-canvas">
        {initials}
      </span>
    </span>
  );
}
