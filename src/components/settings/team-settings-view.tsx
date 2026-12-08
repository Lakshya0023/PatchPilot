"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Loader2,
  Lock,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  canManageMembers,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
} from "@/lib/security/rbac";
import { cn, formatDate, ROLE_BADGE_META } from "@/lib/utils";
import type {
  AppRole,
  Organization,
  OrganizationMemberWithProfile,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TeamSettingsViewProps {
  organization: Organization;
  currentUserId: string;
  currentRole: AppRole;
  initialMembers: OrganizationMemberWithProfile[];
}

export function TeamSettingsView({
  organization,
  currentUserId,
  currentRole,
  initialMembers,
}: TeamSettingsViewProps) {
  const router = useRouter();
  const [members, setMembers] =
    React.useState<OrganizationMemberWithProfile[]>(initialMembers);
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<AppRole>("developer");
  const [isInviting, setIsInviting] = React.useState(false);
  const [updatingUserId, setUpdatingUserId] = React.useState<string | null>(
    null
  );
  const [removeTarget, setRemoveTarget] =
    React.useState<OrganizationMemberWithProfile | null>(null);
  const [isRemoving, setIsRemoving] = React.useState(false);

  const isAdmin = canManageMembers(currentRole);

  async function refreshMembers() {
    const res = await fetch("/api/organizations/members", {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setMembers(data.members ?? []);
    }
    router.refresh();
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setIsInviting(true);
    try {
      const res = await fetch("/api/organizations/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          role: inviteRole,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Failed to add organization member");
        setIsInviting(false);
        return;
      }
      toast.success(`Added ${inviteEmail.trim()} as ${ROLE_LABELS[inviteRole]}`);
      setInviteEmail("");
      await refreshMembers();
    } catch {
      toast.error("Network error while adding member");
    } finally {
      setIsInviting(false);
    }
  }

  async function handleRoleChange(userId: string, role: AppRole) {
    setUpdatingUserId(userId);
    try {
      const res = await fetch("/api/organizations/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Unable to update member role");
        setUpdatingUserId(null);
        return;
      }
      toast.success(`Updated role to ${ROLE_LABELS[role]}`);
      await refreshMembers();
    } catch {
      toast.error("Network error while updating role");
    } finally {
      setUpdatingUserId(null);
    }
  }

  async function handleConfirmRemove() {
    if (!removeTarget) return;
    setIsRemoving(true);
    try {
      const res = await fetch(
        `/api/organizations/members?userId=${encodeURIComponent(removeTarget.user_id)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Unable to remove member");
        setIsRemoving(false);
        return;
      }
      toast.success(`Removed ${removeTarget.profile.full_name} from workspace`);
      setRemoveTarget(null);
      await refreshMembers();
    } catch {
      toast.error("Network error while removing member");
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-gradient text-4xl">
          Team &amp; Role Management
        </h1>
        <p className="mt-1 text-xs text-stone-400">
          Manage organization membership, least-privilege RBAC roles, and tenant
          isolation settings.
        </p>
      </div>

      {/* Organization Overview & RBAC Matrix */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-champagne-500/15 border border-champagne-500/30 text-champagne-300">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <CardTitle>{organization.name}</CardTitle>
                <CardDescription className="font-mono text-[11px]">
                  slug: {organization.slug}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <p className="text-stone-400 leading-relaxed">
              {organization.description ||
                "Tenant-isolated security engineering workspace protected by PostgreSQL Row Level Security."}
            </p>
            <div className="rounded-2xl glass-well p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-stone-500">Your Active Role</span>
                <span
                  className={cn(
                    "rounded px-2 py-0.5 text-[11px] font-medium",
                    ROLE_BADGE_META[currentRole].badgeClass
                  )}
                >
                  {ROLE_LABELS[currentRole]}
                </span>
              </div>
              <p className="text-[11px] text-stone-400 pt-1">
                {ROLE_DESCRIPTIONS[currentRole]}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>RBAC Permission Matrix</CardTitle>
            <CardDescription>
              Enforced identically on Next.js Route Handlers and Supabase RLS
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(["admin", "security_analyst", "developer"] as AppRole[]).map(
              (r) => (
                <div
                  key={r}
                  className="rounded-2xl glass-well p-3.5 space-y-2"
                >
                  <span
                    className={cn(
                      "inline-flex rounded px-2 py-0.5 text-[11px] font-medium",
                      ROLE_BADGE_META[r].badgeClass
                    )}
                  >
                    {ROLE_LABELS[r]}
                  </span>
                  <p className="text-[11px] leading-relaxed text-stone-400">
                    {ROLE_DESCRIPTIONS[r]}
                  </p>
                </div>
              )
            )}
          </CardContent>
        </Card>
      </div>

      {/* Admin Add Member Form */}
      {isAdmin ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-champagne-300" />
              Add Organization Member
            </CardTitle>
            <CardDescription>
              Assign an existing PatchPilot account (registered via Sign Up) to{" "}
              {organization.name} with a specific RBAC role.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleAddMember}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="invite-email">Registered User Email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="developer@company.io"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />
              </div>
              <div className="w-full sm:w-52 space-y-1.5">
                <Label>Assigned Role</Label>
                <Select
                  value={inviteRole}
                  onValueChange={(v) => setInviteRole(v as AppRole)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="developer">Developer</SelectItem>
                    <SelectItem value="security_analyst">
                      Security Analyst
                    </SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit" disabled={isInviting}>
                {isInviting && <Loader2 className="h-4 w-4 animate-spin" />}
                Add Member
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <div className="flex items-center gap-3 rounded-xl glass px-4 py-3 text-xs text-stone-400">
          <Lock className="h-4 w-4 shrink-0 text-stone-500" />
          <span>
            Role assignments and member management are restricted to
            organization <span className="text-champagne-300">Admins</span>.
          </span>
        </div>
      )}

      {/* Organization Members Table */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-white/[0.08]">
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-champagne-300" />
            Organization Members ({members.length})
          </CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] text-[11px] font-medium uppercase tracking-wider text-stone-400">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Joined</th>
                {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {members.map((member) => {
                const isSelf = member.user_id === currentUserId;
                const roleMeta = ROLE_BADGE_META[member.role];

                return (
                  <tr
                    key={member.id}
                    className="transition-colors hover:bg-white/[0.04]"
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap font-medium text-stone-100">
                      <span className="inline-flex items-center gap-2">
                        <Shield className="h-3.5 w-3.5 text-champagne-300" />
                        {member.profile.full_name}
                        {isSelf && (
                          <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] text-stone-400">
                            You
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[11px] text-stone-400">
                      {member.profile.email}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {isAdmin && !isSelf ? (
                        <div className="w-44">
                          <Select
                            value={member.role}
                            onValueChange={(v) =>
                              void handleRoleChange(member.user_id, v as AppRole)
                            }
                            disabled={updatingUserId === member.user_id}
                          >
                            <SelectTrigger className="h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="security_analyst">
                                Security Analyst
                              </SelectItem>
                              <SelectItem value="developer">Developer</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      ) : (
                        <span
                          className={cn(
                            "inline-flex rounded px-2 py-0.5 text-[11px] font-medium",
                            roleMeta.badgeClass
                          )}
                        >
                          {roleMeta.label}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[11px] text-stone-400">
                      {formatDate(member.created_at)}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        {isSelf ? (
                          <span className="text-[11px] text-stone-500">
                            Protected
                          </span>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
                            onClick={() => setRemoveTarget(member)}
                            aria-label={`Remove ${member.profile.full_name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title="Remove member from organization?"
        description={`${removeTarget?.profile.full_name ?? ""} (${removeTarget?.profile.email ?? ""}) will immediately lose access to ${organization.name} projects and findings.`}
        confirmLabel="Remove Member"
        isLoading={isRemoving}
        onConfirm={handleConfirmRemove}
      />
    </div>
  );
}
