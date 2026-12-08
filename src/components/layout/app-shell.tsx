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
          <Link href="/dashboard" onClick={() => setMobileNavOpen(false)}>
            <BrandLogo size="sm" showTagline />
          </Link>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="flex h-8 w-8 items-center justify-center rounded-full text-stone-400 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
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
              className="group flex w-full items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all duration-300 hover:border-white/[0.16] hover:bg-white/[0.08] cursor-pointer"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="chip-3d flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-champagne-500/20 text-champagne-200">
                  <Building2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-stone-100">
                    {auth.activeOrganization.name}
                  </p>
                  <p className="truncate text-[10px] font-mono text-stone-400">
                    {ROLE_LABELS[auth.role]}
                  </p>
                </div>
              </div>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-stone-500 transition-colors group-hover:text-stone-300" />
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
                    <p className="truncate text-xs font-medium text-stone-100">
                      {m.organization.name}
                    </p>
                    <p className="text-[10px] text-stone-400">
                      {ROLE_LABELS[m.role]}
                    </p>
                  </div>
                  {active && <Check className="h-3.5 w-3.5 text-champagne-300" />}
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setCreateOrgOpen(true)}>
              <Plus className="h-3.5 w-3.5 text-champagne-300" />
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
                    ? "bg-[linear-gradient(135deg,rgba(232,213,176,0.26),rgba(246,231,200,0.12)_55%,rgba(201,164,106,0.08))] text-white border border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_8px_24px_-10px_rgba(201,164,106,0.8)]"
                    : "text-stone-400 hover:translate-x-0.5 hover:bg-white/[0.06] hover:text-stone-100 border border-transparent"
                )}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute -left-[7px] top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-gradient-to-b from-champagne-300 to-champagne-300 shadow-[0_0_12px_rgba(246,231,200,0.9)]"
                  />
                )}
                <span className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-xl transition-all duration-300",
                      isActive
                        ? "chip-3d text-champagne-200"
                        : "text-stone-500 group-hover:text-stone-200"
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                  </span>
                  {item.label}
                </span>
                {item.restricted && (
                  <Lock
                    className="h-3 w-3 text-stone-500"
                    aria-label="Restricted role"
                  />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Security Role Status Card */}
      <div className="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.04] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-stone-500">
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
            <p className="truncate text-xs font-medium text-stone-100">
              {auth.profile.full_name}
            </p>
            <p className="truncate text-[11px] text-stone-500">
              {auth.profile.email}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen text-stone-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-3 lg:left-3 lg:z-30 lg:block lg:w-64">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#050404]/60 backdrop-blur-md animate-overlay-in"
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
              className="flex h-10 w-10 items-center justify-center rounded-full text-stone-300 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-[13px] text-stone-400 min-w-0 pl-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-stone-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                <span className="truncate max-w-[14rem]">
                  {auth.activeOrganization.name}
                </span>
              </span>
              <span className="text-stone-600">/</span>
              <span className="capitalize font-medium text-white truncate">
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
                  <Bell className="h-4 w-4 text-stone-200" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400/60" />
                      <span className="relative flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gradient-to-br from-rose-400 to-rose-600 px-1 text-[10px] font-bold text-white shadow-[0_0_12px_rgba(244,63,94,0.7)]">
                        {unreadCount}
                      </span>
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <div className="flex items-center justify-between px-3 py-2">
                  <span className="text-sm font-semibold text-white">
                    Security Alerts
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleMarkAllRead()}
                      className="rounded-full px-2 py-0.5 text-[11px] font-medium text-champagne-300 transition-colors hover:bg-champagne-400/10 hover:text-champagne-200 cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <DropdownMenuSeparator />
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs leading-relaxed text-stone-400">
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
                          !n.is_read && "bg-white/[0.05]"
                        )}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="font-medium text-stone-100 truncate">
                            {n.title}
                          </span>
                          <span className="text-[10px] text-stone-500 shrink-0">
                            {formatRelativeTime(n.created_at)}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-400 line-clamp-2">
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
                  className="flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.04] py-1 pl-1 pr-1 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all duration-300 hover:border-white/20 hover:bg-white/[0.09] sm:pr-3.5 cursor-pointer"
                >
                  <Avatar name={auth.profile.full_name} />
                  <span className="hidden text-[13px] font-medium text-stone-100 sm:inline">
                    {auth.profile.full_name}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <p className="truncate text-xs font-medium text-stone-100">
                    {auth.profile.full_name}
                  </p>
                  <p className="truncate text-[11px] font-normal text-stone-400">
                    {auth.profile.email}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => router.push("/settings")}>
                  <UserIcon className="h-3.5 w-3.5 text-stone-400" />
                  Team &amp; Role Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => void handleLogout()}
                  disabled={isLoggingOut}
                  className="text-rose-300 focus:bg-rose-500/15 focus:text-rose-200"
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
    <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-conic p-[1.5px] shadow-[0_4px_14px_-4px_rgba(232,213,176,0.8)]">
      <span className="flex h-full w-full items-center justify-center rounded-full bg-[radial-gradient(circle_at_30%_20%,#3a332b,#110f0c)] text-[11px] font-semibold text-white">
        {initials}
      </span>
    </span>
  );
}
