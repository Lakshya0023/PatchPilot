"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Eye,
  Filter,
  Info,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import {
  classifyCvssSeverity,
  CVSS_GUIDANCE_NOTE,
  isCvssScoreAlignedWithSeverity,
} from "@/lib/security/cvss";
import {
  canCreateVulnerability,
  canDeleteVulnerability,
  canEditFullVulnerability,
} from "@/lib/security/rbac";
import {
  cn,
  formatDate,
  SEVERITY_META,
  VULNERABILITY_STATUS_META,
} from "@/lib/utils";
import type {
  AppRole,
  OrganizationMemberWithProfile,
  Project,
  VulnerabilitySeverity,
  VulnerabilityStatus,
  VulnerabilityWithRelations,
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

interface VulnerabilitiesViewProps {
  initialVulnerabilities: VulnerabilityWithRelations[];
  projects: Array<Pick<Project, "id" | "name" | "environment" | "status">>;
  members: OrganizationMemberWithProfile[];
  role: AppRole;
  initialProjectFilter?: string;
  initialHighlightId?: string;
  openCreateOnMount?: boolean;
}

interface VulnerabilityFormState {
  project_id: string;
  title: string;
  description: string;
  severity: VulnerabilitySeverity;
  cvss_score: string;
  cvss_vector: string;
  cwe_id: string;
  status: VulnerabilityStatus;
  affected_component: string;
  assigned_to: string;
  remediation_notes: string;
}

const UNASSIGNED_VALUE = "__unassigned__";

export function VulnerabilitiesView({
  initialVulnerabilities,
  projects,
  members,
  role,
  initialProjectFilter = "all",
  initialHighlightId,
  openCreateOnMount = false,
}: VulnerabilitiesViewProps) {
  const router = useRouter();
  const [vulnerabilities, setVulnerabilities] = React.useState<
    VulnerabilityWithRelations[]
  >(initialVulnerabilities);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [severityFilter, setSeverityFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [projectFilter, setProjectFilter] = React.useState<string>(
    initialProjectFilter || "all"
  );

  const [inspectTarget, setInspectTarget] =
    React.useState<VulnerabilityWithRelations | null>(() =>
      initialHighlightId
        ? initialVulnerabilities.find((v) => v.id === initialHighlightId) ?? null
        : null
    );

  const [formOpen, setFormOpen] = React.useState(
    openCreateOnMount && canCreateVulnerability(role) && projects.length > 0
  );
  const [editingTarget, setEditingTarget] =
    React.useState<VulnerabilityWithRelations | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  const [formState, setFormState] = React.useState<VulnerabilityFormState>({
    project_id: projects[0]?.id ?? "",
    title: "",
    description: "",
    severity: "high",
    cvss_score: "7.5",
    cvss_vector: "",
    cwe_id: "",
    status: "open",
    affected_component: "",
    assigned_to: UNASSIGNED_VALUE,
    remediation_notes: "",
  });

  const [deleteTarget, setDeleteTarget] =
    React.useState<VulnerabilityWithRelations | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const allowCreate = canCreateVulnerability(role);
  const allowFullEdit = canEditFullVulnerability(role);
  const allowDelete = canDeleteVulnerability(role);
  const isDeveloperEdit = Boolean(editingTarget && !allowFullEdit);

  function openCreateDialog() {
    if (projects.length === 0) {
      toast.error("Create a project first before logging a vulnerability.");
      return;
    }
    setEditingTarget(null);
    setFormError(null);
    setFormState({
      project_id:
        projectFilter !== "all" ? projectFilter : (projects[0]?.id ?? ""),
      title: "",
      description: "",
      severity: "high",
      cvss_score: "7.5",
      cvss_vector: "",
      cwe_id: "",
      status: "open",
      affected_component: "",
      assigned_to: UNASSIGNED_VALUE,
      remediation_notes: "",
    });
    setFormOpen(true);
  }

  function openEditDialog(v: VulnerabilityWithRelations) {
    setEditingTarget(v);
    setFormError(null);
    setFormState({
      project_id: v.project_id,
      title: v.title,
      description: v.description,
      severity: v.severity,
      cvss_score: v.cvss_score.toFixed(1),
      cvss_vector: v.cvss_vector ?? "",
      cwe_id: v.cwe_id ?? "",
      status: v.status,
      affected_component: v.affected_component,
      assigned_to: v.assigned_to ?? UNASSIGNED_VALUE,
      remediation_notes: v.remediation_notes,
    });
    setFormOpen(true);
  }

  function handleCvssChange(rawValue: string) {
    setFormState((prev) => {
      const numeric = Number.parseFloat(rawValue);
      if (Number.isFinite(numeric) && numeric >= 0 && numeric <= 10) {
        return {
          ...prev,
          cvss_score: rawValue,
          severity: classifyCvssSeverity(numeric),
        };
      }
      return { ...prev, cvss_score: rawValue };
    });
  }

  async function refreshVulnerabilities() {
    const res = await fetch("/api/vulnerabilities", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setVulnerabilities(data.vulnerabilities ?? []);
    }
    router.refresh();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setIsSaving(true);

    const payload = isDeveloperEdit
      ? {
          status: formState.status,
          remediation_notes: formState.remediation_notes,
        }
      : {
          project_id: formState.project_id,
          title: formState.title,
          description: formState.description,
          severity: formState.severity,
          cvss_score: Number.parseFloat(formState.cvss_score),
          cvss_vector: formState.cvss_vector,
          cwe_id: formState.cwe_id,
          status: formState.status,
          affected_component: formState.affected_component,
          assigned_to:
            formState.assigned_to === UNASSIGNED_VALUE
              ? null
              : formState.assigned_to,
          remediation_notes: formState.remediation_notes,
        };

    try {
      const res = await fetch(
        editingTarget
          ? `/api/vulnerabilities/${editingTarget.id}`
          : "/api/vulnerabilities",
        {
          method: editingTarget ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error ?? "Unable to save vulnerability.");
        setIsSaving(false);
        return;
      }

      toast.success(
        editingTarget
          ? "Vulnerability record updated"
          : "Vulnerability registered in queue"
      );
      setFormOpen(false);
      await refreshVulnerabilities();
    } catch {
      setFormError("Network error while saving vulnerability.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/vulnerabilities/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Unable to delete vulnerability");
        setIsDeleting(false);
        return;
      }
      toast.success(`Deleted "${deleteTarget.title}"`);
      setDeleteTarget(null);
      if (inspectTarget?.id === deleteTarget.id) setInspectTarget(null);
      await refreshVulnerabilities();
    } catch {
      toast.error("Network error while deleting vulnerability");
    } finally {
      setIsDeleting(false);
    }
  }

  const parsedScore = Number.parseFloat(formState.cvss_score);
  const hasCvssDivergence =
    !isDeveloperEdit &&
    Number.isFinite(parsedScore) &&
    parsedScore >= 0 &&
    parsedScore <= 10 &&
    !isCvssScoreAlignedWithSeverity(parsedScore, formState.severity);

  const filtered = vulnerabilities.filter((v) => {
    if (severityFilter !== "all" && v.severity !== severityFilter) return false;
    if (statusFilter !== "all" && v.status !== statusFilter) return false;
    if (projectFilter !== "all" && v.project_id !== projectFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      v.title.toLowerCase().includes(q) ||
      v.description.toLowerCase().includes(q) ||
      v.affected_component.toLowerCase().includes(q) ||
      (v.cwe_id?.toLowerCase().includes(q) ?? false) ||
      (v.project?.name.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-gradient text-4xl">
            Vulnerabilities
          </h1>
          <p className="mt-1 text-xs text-muted">
            Triage security findings, assign engineers, track CVSS risk bands,
            and verify remediation.
          </p>
        </div>
        {allowCreate && (
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            Log Vulnerability
          </Button>
        )}
      </div>

      {/* Search & Multi-Filter Toolbar */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                placeholder="Search title, CWE, affected component, or project..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="md:col-span-2">
              <Select value={severityFilter} onValueChange={setSeverityFilter}>
                <SelectTrigger aria-label="Filter by severity">
                  <SelectValue placeholder="Severity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Severities</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="informational">Informational</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger aria-label="Filter by status">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="in_review">In Review</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="accepted_risk">Accepted Risk</SelectItem>
                  <SelectItem value="false_positive">False Positive</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-3">
              <Select value={projectFilter} onValueChange={setProjectFilter}>
                <SelectTrigger aria-label="Filter by project">
                  <SelectValue placeholder="All Projects" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Projects</SelectItem>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {(searchQuery ||
            severityFilter !== "all" ||
            statusFilter !== "all" ||
            projectFilter !== "all") && (
            <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 text-ink" />
                Showing {filtered.length} of {vulnerabilities.length} findings
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSeverityFilter("all");
                  setStatusFilter("all");
                  setProjectFilter("all");
                }}
                className="font-medium link-accent cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Vulnerabilities Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title={
            vulnerabilities.length === 0
              ? "No vulnerabilities logged yet"
              : "No matching vulnerabilities"
          }
          description={
            vulnerabilities.length === 0
              ? "Run an AI scan on a project's repository to detect real vulnerabilities, or log findings manually."
              : "Adjust your search or severity/status/project filters."
          }
          action={
            allowCreate && vulnerabilities.length === 0 && projects.length > 0 ? (
              <Button onClick={openCreateDialog}>
                <Plus className="h-4 w-4" />
                Register First Vulnerability
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-surface text-[11px] font-medium uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">CVSS</th>
                  <th className="px-4 py-3">Finding &amp; Component</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Discovered</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((vuln) => {
                  const sevMeta = SEVERITY_META[vuln.severity];
                  const statusMeta = VULNERABILITY_STATUS_META[vuln.status];

                  return (
                    <tr
                      key={vuln.id}
                      className="transition-colors hover:bg-hover"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium",
                            sevMeta.badgeClass
                          )}
                        >
                          <sevMeta.icon className="h-3 w-3" aria-hidden="true" />
                          {sevMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono font-semibold text-ink">
                        {vuln.cvss_score.toFixed(1)}
                      </td>
                      <td className="px-4 py-3.5 max-w-sm">
                        <button
                          type="button"
                          onClick={() => setInspectTarget(vuln)}
                          className="text-left font-medium text-ink hover:text-ink transition-colors cursor-pointer line-clamp-1"
                        >
                          {vuln.title}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
                          <span className="truncate max-w-[220px]">
                            {vuln.affected_component}
                          </span>
                          {vuln.cwe_id && (
                            <span className="rounded-full bg-hover px-2 py-0.5 text-[10px] text-ink">
                              {vuln.cwe_id}
                            </span>
                          )}
                          {vuln.source === "ai_code_review" && (
                            <span className="rounded-full border border-ink bg-hover px-2 py-0.5 text-[10px] text-ink">
                              AI detected
                            </span>
                          )}
                          {vuln.source === "dependency_scan" && (
                            <span className="rounded-full border border-ink bg-hover px-2 py-0.5 text-[10px] text-ink">
                              Dependency
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-ink">
                        {vuln.project?.name ?? "Unknown"}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium",
                            statusMeta.badgeClass
                          )}
                        >
                          {statusMeta.icon && (
                            <statusMeta.icon className="h-3 w-3" aria-hidden="true" />
                          )}
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-ink">
                        {vuln.assignee?.full_name ?? (
                          <span className="text-muted">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[11px] text-muted">
                        {formatDate(vuln.discovered_at)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => setInspectTarget(vuln)}
                            aria-label={`Inspect ${vuln.title}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => openEditDialog(vuln)}
                            aria-label={
                              allowFullEdit
                                ? `Edit ${vuln.title}`
                                : `Remediate ${vuln.title}`
                            }
                          >
                            {allowFullEdit ? (
                              <Pencil className="h-3.5 w-3.5" />
                            ) : (
                              <Wrench className="h-3.5 w-3.5 text-ink" />
                            )}
                          </Button>
                          {allowDelete && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-ink hover:bg-hover hover:text-ink"
                              onClick={() => setDeleteTarget(vuln)}
                              aria-label={`Delete ${vuln.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Inspect Vulnerability Details Modal */}
      <Dialog
        open={Boolean(inspectTarget)}
        onOpenChange={(open) => {
          if (!open) setInspectTarget(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          {inspectTarget && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium",
                      SEVERITY_META[inspectTarget.severity].badgeClass
                    )}
                  >
                    {React.createElement(SEVERITY_META[inspectTarget.severity].icon, {
                      className: "h-3 w-3",
                      "aria-hidden": true,
                    })}
                    {SEVERITY_META[inspectTarget.severity].label} • CVSS{" "}
                    {inspectTarget.cvss_score.toFixed(1)}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium",
                      VULNERABILITY_STATUS_META[inspectTarget.status].badgeClass
                    )}
                  >
                    {VULNERABILITY_STATUS_META[inspectTarget.status].icon &&
                      React.createElement(VULNERABILITY_STATUS_META[inspectTarget.status].icon!, {
                        className: "h-3 w-3",
                        "aria-hidden": true,
                      })}
                    {VULNERABILITY_STATUS_META[inspectTarget.status].label}
                  </span>
                  {inspectTarget.cwe_id && (
                    <span className="rounded-full bg-hover px-2.5 py-0.5 font-mono text-[11px] text-ink">
                      {inspectTarget.cwe_id}
                    </span>
                  )}
                  {inspectTarget.source && inspectTarget.source !== "manual" && (
                    <span className="rounded-full border border-ink bg-hover px-2.5 py-0.5 text-[11px] text-ink">
                      {inspectTarget.source === "ai_code_review" ? "AI code review" : "Dependency scan"}
                    </span>
                  )}
                </div>
                <DialogTitle className="text-lg">
                  {inspectTarget.title}
                </DialogTitle>
                <DialogDescription>
                  Project: {inspectTarget.project?.name ?? "Unknown"} • Component:{" "}
                  <span className="font-mono text-ink">
                    {inspectTarget.affected_component}
                  </span>
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-xs">
                <div className="rounded-2xl glass-well p-4 space-y-2">
                  <h4 className="font-semibold text-ink">
                    Technical Description
                  </h4>
                  <p className="leading-relaxed text-ink whitespace-pre-wrap">
                    {inspectTarget.description}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl glass-well p-3">
                    <span className="text-[11px] text-muted">
                      Assigned Engineer
                    </span>
                    <p className="mt-1 font-medium text-ink">
                      {inspectTarget.assignee?.full_name ?? "Unassigned"}
                    </p>
                  </div>
                  <div className="rounded-2xl glass-well p-3">
                    <span className="text-[11px] text-muted">
                      Discovery &amp; Resolution
                    </span>
                    <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-ink">
                      <Calendar className="h-3.5 w-3.5 text-muted" />
                      {formatDate(inspectTarget.discovered_at)}
                      {inspectTarget.resolved_at
                        ? ` → ${formatDate(inspectTarget.resolved_at)}`
                        : ""}
                    </p>
                  </div>
                </div>

                {inspectTarget.cvss_vector && (
                  <div className="rounded-2xl glass-well p-3">
                    <span className="text-[11px] text-muted">
                      CVSS v3.x Vector
                    </span>
                    <p className="mt-1 font-mono text-[11px] text-ink break-all">
                      {inspectTarget.cvss_vector}
                    </p>
                  </div>
                )}

                <div className="rounded-xl border border-ink bg-hover p-4 space-y-1.5">
                  <h4 className="font-semibold text-ink">
                    Remediation Notes
                  </h4>
                  <p className="leading-relaxed text-ink whitespace-pre-wrap">
                    {inspectTarget.remediation_notes ||
                      "No remediation notes recorded yet."}
                  </p>
                </div>
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setInspectTarget(null)}
                >
                  Close
                </Button>
                <Button
                  onClick={() => {
                    const target = inspectTarget;
                    setInspectTarget(null);
                    openEditDialog(target);
                  }}
                >
                  {allowFullEdit ? "Edit Finding" : "Update Remediation"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create / Edit / Developer Remediate Modal */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {!editingTarget
                ? "Log New Vulnerability"
                : isDeveloperEdit
                  ? "Update Remediation Status"
                  : "Edit Vulnerability"}
            </DialogTitle>
            <DialogDescription>
              {isDeveloperEdit
                ? "Developers can update remediation status and remediation notes. Severity and CVSS fields are managed by Security Analysts and Admins."
                : "Record finding details, CVSS base score, component path, and remediation guidance."}
            </DialogDescription>
          </DialogHeader>

          {formError && (
            <div className="rounded-lg border border-ink bg-hover px-3 py-2 text-xs text-ink">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isDeveloperEdit && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Target Project</Label>
                    <Select
                      value={formState.project_id}
                      onValueChange={(v) =>
                        setFormState((s) => ({ ...s, project_id: v }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select project" />
                      </SelectTrigger>
                      <SelectContent>
                        {projects.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="vuln-component">Affected Component</Label>
                    <Input
                      id="vuln-component"
                      placeholder="src/api/auth/login.ts"
                      value={formState.affected_component}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          affected_component: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="vuln-title">Finding Title</Label>
                  <Input
                    id="vuln-title"
                    placeholder="SQL Injection in Settlement Export Filter"
                    value={formState.title}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, title: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="vuln-desc">Description &amp; Impact</Label>
                  <Textarea
                    id="vuln-desc"
                    placeholder="Describe attack vector, affected assets, and business impact..."
                    value={formState.description}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        description: e.target.value,
                      }))
                    }
                    required
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="vuln-cvss">CVSS Score (0.0 – 10.0)</Label>
                    <Input
                      id="vuln-cvss"
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      value={formState.cvss_score}
                      onChange={(e) => handleCvssChange(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Severity</Label>
                    <Select
                      value={formState.severity}
                      onValueChange={(v) =>
                        setFormState((s) => ({
                          ...s,
                          severity: v as VulnerabilitySeverity,
                        }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="critical">Critical</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="informational">
                          Informational
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="vuln-cwe">CWE ID (optional)</Label>
                    <Input
                      id="vuln-cwe"
                      placeholder="CWE-89"
                      value={formState.cwe_id}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, cwe_id: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <div className="rounded-2xl glass-well p-2.5 text-[11px] text-muted flex items-start gap-2">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink" />
                  <div>
                    <p>{CVSS_GUIDANCE_NOTE}</p>
                    {hasCvssDivergence && (
                      <p className="mt-1 text-ink">
                        Note: Numeric score {parsedScore.toFixed(1)} typically
                        maps to{" "}
                        <span className="font-semibold uppercase">
                          {classifyCvssSeverity(parsedScore)}
                        </span>
                        .
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="vuln-vector">CVSS Vector (optional)</Label>
                    <Input
                      id="vuln-vector"
                      placeholder="CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H"
                      value={formState.cvss_vector}
                      onChange={(e) =>
                        setFormState((s) => ({
                          ...s,
                          cvss_vector: e.target.value,
                        }))
                      }
                      className="font-mono text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Assigned Developer</Label>
                    <Select
                      value={formState.assigned_to}
                      onValueChange={(v) =>
                        setFormState((s) => ({ ...s, assigned_to: v }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Unassigned" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={UNASSIGNED_VALUE}>
                          Unassigned
                        </SelectItem>
                        {members.map((m) => (
                          <SelectItem key={m.user_id} value={m.user_id}>
                            {m.profile.full_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={formState.status}
                onValueChange={(v) =>
                  setFormState((s) => ({
                    ...s,
                    status: v as VulnerabilityStatus,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="in_review">In Review</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="accepted_risk">Accepted Risk</SelectItem>
                  <SelectItem value="false_positive">False Positive</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vuln-remediation">Remediation Notes</Label>
              <Textarea
                id="vuln-remediation"
                placeholder="Document mitigation steps, PR links, or verification evidence..."
                value={formState.remediation_notes}
                onChange={(e) =>
                  setFormState((s) => ({
                    ...s,
                    remediation_notes: e.target.value,
                  }))
                }
              />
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
                {editingTarget ? "Save Changes" : "Register Vulnerability"}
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
        title="Delete vulnerability record?"
        description={`Are you sure you want to remove "${deleteTarget?.title ?? ""}"? This deletion will be permanently recorded in the audit log.`}
        confirmLabel="Delete Vulnerability"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
