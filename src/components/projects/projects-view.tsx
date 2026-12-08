"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  ExternalLink,
  FolderGit2,
  Loader2,
  Pencil,
  Plus,
  Radar,
  Search,
  ShieldAlert,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  canCreateProject,
  canDeleteProject,
  canRunScans,
  canUpdateProject,
} from "@/lib/security/rbac";
import {
  cn,
  ENVIRONMENT_META,
  formatDate,
  PROJECT_STATUS_META,
} from "@/lib/utils";
import type {
  AppRole,
  OrganizationMemberWithProfile,
  ProjectEnvironment,
  ProjectStatus,
  ProjectWithDetails,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface ProjectsViewProps {
  initialProjects: ProjectWithDetails[];
  members: OrganizationMemberWithProfile[];
  role: AppRole;
  currentUserId: string;
  openCreateOnMount?: boolean;
}

interface ProjectFormState {
  name: string;
  description: string;
  status: ProjectStatus;
  environment: ProjectEnvironment;
  repository_url: string;
  owner_id: string;
}

export function ProjectsView({
  initialProjects,
  members,
  role,
  currentUserId,
  openCreateOnMount = false,
}: ProjectsViewProps) {
  const router = useRouter();
  const [projects, setProjects] = React.useState<ProjectWithDetails[]>(initialProjects);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");

  const [formOpen, setFormOpen] = React.useState(
    openCreateOnMount && canCreateProject(role)
  );
  const [editingProject, setEditingProject] =
    React.useState<ProjectWithDetails | null>(null);
  const [formState, setFormState] = React.useState<ProjectFormState>({
    name: "",
    description: "",
    status: "active",
    environment: "production",
    repository_url: "",
    owner_id: currentUserId,
  });
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  const [deleteTarget, setDeleteTarget] =
    React.useState<ProjectWithDetails | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const allowCreate = canCreateProject(role);
  const allowUpdate = canUpdateProject(role);
  const allowDelete = canDeleteProject(role);
  const allowScan = canRunScans(role);

  function openCreateDialog() {
    setEditingProject(null);
    setFormError(null);
    setFormState({
      name: "",
      description: "",
      status: "active",
      environment: "production",
      repository_url: "",
      owner_id: currentUserId,
    });
    setFormOpen(true);
  }

  function openEditDialog(project: ProjectWithDetails) {
    setEditingProject(project);
    setFormError(null);
    setFormState({
      name: project.name,
      description: project.description,
      status: project.status,
      environment: project.environment,
      repository_url: project.repository_url ?? "",
      owner_id: project.owner_id ?? currentUserId,
    });
    setFormOpen(true);
  }

  async function refreshProjects() {
    const res = await fetch("/api/projects", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setProjects(data.projects ?? []);
    }
    router.refresh();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setIsSaving(true);

    const payload = {
      name: formState.name,
      description: formState.description,
      status: formState.status,
      environment: formState.environment,
      repository_url: formState.repository_url,
      owner_id: formState.owner_id || null,
    };

    try {
      const res = await fetch(
        editingProject ? `/api/projects/${editingProject.id}` : "/api/projects",
        {
          method: editingProject ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error ?? "Unable to save project.");
        setIsSaving(false);
        return;
      }

      toast.success(
        editingProject
          ? `Updated project "${formState.name}"`
          : `Created project "${formState.name}"`
      );
      setFormOpen(false);
      await refreshProjects();
    } catch {
      setFormError("Network error while saving project.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/projects/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Unable to delete project");
        setIsDeleting(false);
        return;
      }
      toast.success(`Deleted project "${deleteTarget.name}"`);
      setDeleteTarget(null);
      await refreshProjects();
    } catch {
      toast.error("Network error while deleting project");
    } finally {
      setIsDeleting(false);
    }
  }

  const filtered = projects.filter((p) => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.environment.toLowerCase().includes(q) ||
      (p.owner?.full_name.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-gradient text-4xl">
            Projects
          </h1>
          <p className="mt-1 text-xs text-stone-400">
            Manage SDLC applications, ownership boundaries, and per-project
            vulnerability exposure.
          </p>
        </div>
        {allowCreate && (
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            New Project
          </Button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
          <Input
            placeholder="Search projects, descriptions, or owners..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="w-full sm:w-48">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger aria-label="Filter by project status">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="in_review">In Review</SelectItem>
              <SelectItem value="on_hold">On Hold</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Projects Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderGit2}
          title={
            projects.length === 0
              ? "No projects in this organization"
              : "No projects match your filter"
          }
          description={
            projects.length === 0
              ? "Register your applications, APIs, and services to begin tracking vulnerabilities across your SDLC."
              : "Adjust your search terms or status filter to view matching projects."
          }
          action={
            allowCreate && projects.length === 0 ? (
              <Button onClick={openCreateDialog}>
                <Plus className="h-4 w-4" />
                Create First Project
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => {
            const statusMeta = PROJECT_STATUS_META[project.status];
            const envMeta = ENVIRONMENT_META[project.environment];

            return (
              <Card
                key={project.id}
                className="flex flex-col justify-between transition-all duration-500 ease-[cubic-bezier(0.22,1.2,0.36,1)] hover:-translate-y-1.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_30px_60px_-20px_rgba(0,0,0,0.8),0_0_40px_-12px_rgba(232,213,176,0.5)]"
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "rounded px-2 py-0.5 text-[10px] font-medium",
                            statusMeta.badgeClass
                          )}
                        >
                          {statusMeta.label}
                        </span>
                        <span
                          className={cn(
                            "rounded px-2 py-0.5 text-[10px] font-medium",
                            envMeta.badgeClass
                          )}
                        >
                          {envMeta.label}
                        </span>
                      </div>
                      <h2 className="truncate text-base font-semibold text-white">
                        {project.name}
                      </h2>
                    </div>

                    {(allowUpdate || allowDelete) && (
                      <div className="flex shrink-0 items-center gap-1">
                        {allowUpdate && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEditDialog(project)}
                            aria-label={`Edit ${project.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {allowDelete && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300"
                            onClick={() => setDeleteTarget(project)}
                            aria-label={`Delete ${project.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-stone-400 line-clamp-3 min-h-[3.5rem]">
                    {project.description || "No description provided."}
                  </p>

                  {/* Risk Pill Summary */}
                  <div className="grid grid-cols-3 gap-2 rounded-2xl glass-well p-3 text-center">
                    <div>
                      <p className="font-mono text-sm font-semibold text-rose-400">
                        {project.vulnerability_counts.critical}
                      </p>
                      <p className="text-[10px] text-stone-500">Critical</p>
                    </div>
                    <div>
                      <p className="font-mono text-sm font-semibold text-amber-300">
                        {project.vulnerability_counts.open}
                      </p>
                      <p className="text-[10px] text-stone-500">Open</p>
                    </div>
                    <div>
                      <p className="font-mono text-sm font-semibold text-emerald-400">
                        {project.vulnerability_counts.resolved}
                      </p>
                      <p className="text-[10px] text-stone-500">Resolved</p>
                    </div>
                  </div>

                  {/* Metadata Footer */}
                  <div className="space-y-1.5 border-t border-white/[0.08] pt-3 text-[11px] text-stone-400">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <UserIcon className="h-3 w-3 text-stone-500" />
                        {project.owner?.full_name ?? "Unassigned"}
                      </span>
                      <span className="inline-flex items-center gap-1.5 shrink-0 font-mono text-[10px] text-stone-500">
                        <Calendar className="h-3 w-3" />
                        {formatDate(project.created_at)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <Link
                        href={`/vulnerabilities?projectId=${project.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-champagne-300 hover:text-champagne-200"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Inspect {project.vulnerability_counts.total} findings
                      </Link>
                      {allowScan && (
                        <Link
                          href={`/scans?projectId=${project.id}`}
                          className="inline-flex items-center gap-1 rounded-full border border-champagne-300/25 bg-champagne-300/10 px-2.5 py-1 text-[11px] font-medium text-champagne-200 transition-colors hover:bg-champagne-300/20"
                        >
                          <Radar className="h-3 w-3" />
                          AI Scan
                        </Link>
                      )}
                      {project.repository_url && (
                        <a
                          href={project.repository_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-stone-400 hover:text-stone-200"
                        >
                          Repo
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingProject ? "Update Project" : "Create Project"}
            </DialogTitle>
            <DialogDescription>
              {editingProject
                ? "Modify application metadata, status, or engineering ownership."
                : "Register a new repository, service, or application in this organization."}
            </DialogDescription>
          </DialogHeader>

          {formError && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="proj-name">Project name</Label>
              <Input
                id="proj-name"
                placeholder="Payments Core API"
                value={formState.name}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, name: e.target.value }))
                }
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proj-desc">Description</Label>
              <Textarea
                id="proj-desc"
                placeholder="Architecture scope, data sensitivity, and trust boundaries..."
                value={formState.description}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, description: e.target.value }))
                }
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={formState.status}
                  onValueChange={(v) =>
                    setFormState((s) => ({ ...s, status: v as ProjectStatus }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="in_review">In Review</SelectItem>
                    <SelectItem value="on_hold">On Hold</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Environment</Label>
                <Select
                  value={formState.environment}
                  onValueChange={(v) =>
                    setFormState((s) => ({
                      ...s,
                      environment: v as ProjectEnvironment,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="production">Production</SelectItem>
                    <SelectItem value="staging">Staging</SelectItem>
                    <SelectItem value="development">Development</SelectItem>
                    <SelectItem value="internal">Internal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Project Owner</Label>
                <Select
                  value={formState.owner_id}
                  onValueChange={(v) =>
                    setFormState((s) => ({ ...s, owner_id: v }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select owner" />
                  </SelectTrigger>
                  <SelectContent>
                    {members.map((m) => (
                      <SelectItem key={m.user_id} value={m.user_id}>
                        {m.profile.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="proj-repo">Repository URL (optional)</Label>
                <Input
                  id="proj-repo"
                  type="url"
                  placeholder="https://github.com/org/repo"
                  value={formState.repository_url}
                  onChange={(e) =>
                    setFormState((s) => ({
                      ...s,
                      repository_url: e.target.value,
                    }))
                  }
                />
                <p className="text-[11px] leading-relaxed text-stone-500">
                  Add a GitHub URL so the AI Scanner can review this
                  project&apos;s real code and dependencies.
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingProject ? "Save Changes" : "Create Project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete project permanently?"
        description={`Deleting "${deleteTarget?.name ?? ""}" will cascade-remove all ${deleteTarget?.vulnerability_counts.total ?? 0} associated vulnerability records. This action is audited and cannot be undone.`}
        confirmLabel="Delete Project"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
