"use client";

import * as React from "react";
import { Lock, ScrollText, Search, ShieldCheck } from "lucide-react";
import type { AuditLog } from "@/types/database";
import { formatDateTime } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AuditLogsViewProps {
  initialLogs: AuditLog[];
  authorized: boolean;
}

export function AuditLogsView({ initialLogs, authorized }: AuditLogsViewProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [resourceFilter, setResourceFilter] = React.useState("all");

  if (!authorized) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-gradient text-4xl">
            Security Audit Logs
          </h1>
          <p className="mt-1 text-xs text-muted">
            Immutable security event ledger for compliance and incident
            response.
          </p>
        </div>
        <Card className="border-ink">
          <CardContent className="py-12 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-hover border border-ink text-ink">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold text-ink">
              Access Restricted (403)
            </h2>
            <p className="mx-auto max-w-md text-xs leading-relaxed text-muted">
              Your current role is <span className="text-ink">Developer</span>.
              Organization audit logs contain security-sensitive activity and
              are enforced by both server checks and PostgreSQL RLS to{" "}
              <span className="text-ink">Admin</span> and{" "}
              <span className="text-ink">Security Analyst</span> roles only.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const filtered = initialLogs.filter((log) => {
    if (resourceFilter !== "all" && log.resource_type !== resourceFilter) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      log.action.toLowerCase().includes(q) ||
      (log.actor_email?.toLowerCase().includes(q) ?? false) ||
      log.resource_type.toLowerCase().includes(q) ||
      JSON.stringify(log.metadata ?? {}).toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-gradient text-4xl">
            Security Audit Logs
          </h1>
          <p className="mt-1 text-xs text-muted">
            Tamper-evident chronological record of authentication, projects,
            findings, and membership changes.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-ink bg-hover px-3 py-1.5 text-[11px] font-mono text-ink">
          <ShieldCheck className="h-3.5 w-3.5" />
          Append-Only (RLS Immutable)
        </span>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            placeholder="Search actor email, action, or metadata..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="w-full sm:w-52">
          <Select value={resourceFilter} onValueChange={setResourceFilter}>
            <SelectTrigger aria-label="Filter by resource type">
              <SelectValue placeholder="Resource type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Resource Types</SelectItem>
              <SelectItem value="auth">Authentication</SelectItem>
              <SelectItem value="project">Projects</SelectItem>
              <SelectItem value="vulnerability">Vulnerabilities</SelectItem>
              <SelectItem value="member">Members &amp; Roles</SelectItem>
              <SelectItem value="organization">Organization</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No audit events match your query"
          description="Security-sensitive operations automatically generate immutable records here."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-surface text-[11px] font-medium uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((log) => (
                  <tr
                    key={log.id}
                    className="transition-colors hover:bg-hover"
                  >
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px] text-muted">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink">
                      {log.actor_email ?? "system"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="rounded-md border border-line bg-hover px-2 py-0.5 font-mono text-[11px] text-ink">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap capitalize text-ink">
                      {log.resource_type}
                    </td>
                    <td className="px-4 py-3 max-w-md font-mono text-[11px] text-muted truncate">
                      {JSON.stringify(log.metadata ?? {})}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
