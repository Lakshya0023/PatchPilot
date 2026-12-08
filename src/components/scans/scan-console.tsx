"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Code2,
  Cpu,
  FileCode2,
  GitBranch,
  History,
  KeyRound,
  Loader2,
  Package,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { canRunScans } from "@/lib/security/rbac";
import { cn, formatRelativeTime, SEVERITY_META } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ScanFindingSummary, ScanResult } from "@/lib/scanner/run-scan";
import type { AiReviewStatus } from "@/lib/scanner/ai-review";
import type { AppRole, Project, ScanMode, ScanWithProject } from "@/types/database";

type ScanProject = Pick<Project, "id" | "name" | "repository_url" | "environment" | "status">;

interface ScanConsoleProps {
  projects: ScanProject[];
  initialScans: ScanWithProject[];
  initialProjectId?: string;
  role: AppRole;
  aiStatus: AiReviewStatus;
  migrationRequired: boolean;
}

interface LogLine {
  id: number;
  kind: "progress" | "warning" | "error" | "success";
  message: string;
  at: Date;
}

const SOURCE_LABEL: Record<ScanFindingSummary["source"], { label: string; icon: typeof Bot }> = {
  ai_code_review: { label: "AI review", icon: Bot },
  dependency_scan: { label: "Dependency", icon: Package },
  manual: { label: "Manual", icon: ShieldAlert },
};

function isGitHubUrl(url: string | null): boolean {
  return !!url && /^https?:\/\/(www\.)?github\.com\/[^/]+\/[^/]+/i.test(url.trim());
}

export function ScanConsole({
  projects,
  initialScans,
  initialProjectId,
  role,
  aiStatus,
  migrationRequired,
}: ScanConsoleProps) {
  const aiConfigured = aiStatus.ready;
  const isLocalAi = aiStatus.provider === "ollama";
  const isGroq = aiStatus.provider === "groq";
  const router = useRouter();
  const allowRun = canRunScans(role);

  const [projectId, setProjectId] = React.useState<string>(() =>
    initialProjectId && projects.some((p) => p.id === initialProjectId)
      ? initialProjectId
      : (projects[0]?.id ?? "")
  );
  const project = projects.find((p) => p.id === projectId) ?? null;
  const hasRepo = isGitHubUrl(project?.repository_url ?? null);

  const [mode, setMode] = React.useState<ScanMode>(() => (hasRepo ? "repository" : "snippet"));
  const [runAi, setRunAi] = React.useState(aiConfigured);
  const [runDeps, setRunDeps] = React.useState(true);
  const [filename, setFilename] = React.useState("");
  const [code, setCode] = React.useState("");

  const [running, setRunning] = React.useState(false);
  const [log, setLog] = React.useState<LogLine[]>([]);
  const [result, setResult] = React.useState<ScanResult | null>(null);
  const logCounter = React.useRef(0);
  const logEndRef = React.useRef<HTMLDivElement>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => () => abortRef.current?.abort(), []);
  React.useEffect(() => {
    logEndRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [log.length]);

  function pushLog(kind: LogLine["kind"], message: string) {
    logCounter.current += 1;
    const id = logCounter.current;
    setLog((prev) => [...prev, { id, kind, message, at: new Date() }]);
  }

  function handleProjectChange(id: string) {
    setProjectId(id);
    const next = projects.find((p) => p.id === id);
    setMode(isGitHubUrl(next?.repository_url ?? null) ? "repository" : "snippet");
  }

  const canSubmit =
    allowRun &&
    !running &&
    !migrationRequired &&
    !!project &&
    (runAi || runDeps) &&
    (mode === "repository" ? hasRepo : code.trim().length > 0);

  async function startScan(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit || !project) return;

    setRunning(true);
    setResult(null);
    setLog([]);
    pushLog("progress", `Starting ${mode === "repository" ? "repository" : "code"} scan for ${project.name}`);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          project_id: project.id,
          mode,
          run_ai_review: runAi,
          run_dependencies: runDeps,
          snippet: mode === "snippet" ? { filename: filename.trim(), code } : undefined,
        }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Scan request failed (HTTP ${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          let evt: { type: string; message?: string; result?: ScanResult };
          try {
            evt = JSON.parse(line);
          } catch {
            continue;
          }
          if (evt.type === "progress" && evt.message) pushLog("progress", evt.message);
          else if (evt.type === "warning" && evt.message) pushLog("warning", evt.message);
          else if (evt.type === "error" && evt.message) {
            finished = true;
            pushLog("error", evt.message);
            toast.error(evt.message);
          } else if (evt.type === "done" && evt.result) {
            finished = true;
            setResult(evt.result);
            pushLog(
              "success",
              `Scan complete: ${evt.result.findingsNew} new finding${evt.result.findingsNew === 1 ? "" : "s"} added to the register`
            );
            toast.success(
              evt.result.findingsNew > 0
                ? `${evt.result.findingsNew} new vulnerabilities detected`
                : "Scan complete: no new vulnerabilities"
            );
          }
        }
      }

      if (!finished) {
        pushLog("error", "The connection closed before the scan finished. Check scan history below.");
      }
      router.refresh();
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
      const message = error instanceof Error ? error.message : "Network error while scanning";
      pushLog("error", message);
      toast.error(message);
    } finally {
      abortRef.current = null;
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2">
        <p className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.22em] text-ink">
          <Sparkles className="h-3.5 w-3.5" />
          AI Mode
        </p>
        <h1 className="font-display text-gradient text-4xl">AI Vulnerability Scanner</h1>
        <p className="max-w-2xl text-[13px] leading-relaxed text-muted">
          Scan a project&apos;s real GitHub repository. An AI model reviews the source code
          for exploitable flaws, and every locked dependency is checked against the
          OSV.dev advisory database. New findings go straight into your vulnerability
          register.
        </p>
      </div>

      {/* Configuration banners */}
      {migrationRequired && (
        <Notice tone="danger" icon={AlertTriangle} title="Database update required">
          Run <code className="font-mono text-ink">supabase/migrations/202612080001_ai_scans.sql</code> in
          the Supabase SQL Editor to enable scanning, then reload this page.
        </Notice>
      )}
      {!aiConfigured && (
        <Notice tone="warning" icon={KeyRound} title="AI code review is not available yet">
          {aiStatus.message ?? "AI review is not configured."} Dependency scanning works without it.
        </Notice>
      )}
      {aiConfigured && isLocalAi && (
        <Notice tone="info" icon={Cpu} title={`Free local AI: ${aiStatus.model?.replace(/^ollama\//, "")}`}>
          AI code review runs on this computer with Ollama: no API key, no cost, and your code never
          leaves your machine. Local models are slower and less thorough than Claude, so scans are
          limited to the 40 most security-relevant files.
        </Notice>
      )}
      {aiConfigured && isGroq && (
        <Notice tone="info" icon={Cpu} title="Free hosted AI (Groq)">
          AI code review sends the selected source files to Groq, an external AI service, for
          analysis. Don&apos;t scan code you aren&apos;t allowed to share. Because the free tier is
          small, each scan reviews up to 10 of the most security-relevant files, and busy periods
          may hit the shared limit; try again a little later if that happens.
        </Notice>
      )}
      {!allowRun && (
        <Notice tone="info" icon={ShieldCheck} title="View-only access">
          Only Admins and Security Analysts can start scans. You can still review past scans and their findings.
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Scan configuration */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Radar className="h-4 w-4 text-ink" />
              New scan
            </CardTitle>
            <CardDescription>Choose a project and what to analyse.</CardDescription>
          </CardHeader>
          <CardContent>
            {projects.length === 0 ? (
              <EmptyState
                icon={GitBranch}
                title="No projects yet"
                description="Create a project with its GitHub repository URL, then come back to scan it."
                action={
                  <Button asChild size="sm">
                    <Link href="/projects?new=1">Create project</Link>
                  </Button>
                }
              />
            ) : (
              <form onSubmit={startScan} className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="scan-project">Project</Label>
                  <Select value={projectId} onValueChange={handleProjectChange} disabled={running}>
                    <SelectTrigger id="scan-project">
                      <SelectValue placeholder="Select a project" />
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
                  <Label>Source</Label>
                  <div className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-surface p-1">
                    {(
                      [
                        { value: "repository", label: "GitHub repository", icon: GitBranch },
                        { value: "snippet", label: "Paste code", icon: Code2 },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={running}
                        onClick={() => setMode(opt.value)}
                        aria-pressed={mode === opt.value}
                        className={cn(
                          "inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-all",
                          mode === opt.value
                            ? "bg-primary text-on-primary shadow"
                            : "text-muted hover:bg-hover hover:text-ink"
                        )}
                      >
                        <opt.icon className="h-3.5 w-3.5" />
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {mode === "repository" ? (
                  hasRepo ? (
                    <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-3 text-xs text-ink">
                      <GitBranch className="h-4 w-4 shrink-0 text-ink" />
                      <span className="truncate font-mono">
                        {project?.repository_url?.replace(/^https?:\/\/(www\.)?/, "")}
                      </span>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-ink bg-hover px-3.5 py-3 text-xs leading-relaxed text-ink">
                      This project has no GitHub repository URL.{" "}
                      <Link href="/projects" className="font-medium link-accent underline">
                        Add one on the Projects page
                      </Link>{" "}
                      or paste code instead.
                    </div>
                  )
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="scan-filename">File name (helps the analysis)</Label>
                      <Input
                        id="scan-filename"
                        placeholder="e.g. src/api/orders.ts or package-lock.json"
                        value={filename}
                        maxLength={200}
                        disabled={running}
                        onChange={(e) => setFilename(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="scan-code">Code</Label>
                      <Textarea
                        id="scan-code"
                        value={code}
                        disabled={running}
                        onChange={(e) => setCode(e.target.value)}
                        placeholder="Paste source code, or a lockfile to check its dependencies"
                        className="min-h-[220px] font-mono text-[12px] leading-relaxed"
                        spellCheck={false}
                      />
                      <p className="text-right text-[10px] text-muted">
                        {code.length.toLocaleString()} / 200,000 characters
                      </p>
                    </div>
                  </div>
                )}

                <fieldset className="space-y-2">
                  <legend className="mb-1.5 text-xs font-medium text-ink">Scanners</legend>
                  <ScannerToggle
                    checked={runAi}
                    onChange={setRunAi}
                    disabled={running || !aiConfigured}
                    icon={Bot}
                    title="AI code review"
                    description={`${isLocalAi ? "A local AI model" : isGroq ? "A hosted AI model (Groq)" : "Claude"} reads the source for injection, auth, access-control, secrets and other exploitable flaws.`}
                  />
                  <ScannerToggle
                    checked={runDeps}
                    onChange={setRunDeps}
                    disabled={running}
                    icon={Package}
                    title="Dependency CVEs"
                    description="Matches lockfile package versions against known advisories (CVE / GHSA) on OSV.dev."
                  />
                </fieldset>

                <Button type="submit" className="w-full" disabled={!canSubmit}>
                  {running ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Scanning…
                    </>
                  ) : (
                    <>
                      <Radar className="h-4 w-4" />
                      Run scan
                    </>
                  )}
                </Button>
                {runAi && aiConfigured && (
                  <p className="text-center text-[10px] leading-relaxed text-muted">
                    {isLocalAi
                      ? "AI review runs locally for free and can take a few minutes on larger repositories."
                      : "AI review sends the selected source files to Anthropic's API and uses API credits."}{" "}
                    Large repositories are sampled to their most security-relevant files.
                  </p>
                )}
              </form>
            )}
          </CardContent>
        </Card>

        {/* Live console & results */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-ink" />
              Scan console
            </CardTitle>
            <CardDescription>Live progress and detected vulnerabilities.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="glass-well max-h-64 min-h-[140px] overflow-y-auto rounded-2xl p-4 font-mono text-[11.5px] leading-relaxed">
              {log.length === 0 ? (
                <p className="text-muted">Waiting for a scan to start…</p>
              ) : (
                <ul className="space-y-1.5">
                  {log.map((line) => (
                    <li key={line.id} className="flex gap-2.5">
                      <span className="shrink-0 text-muted">
                        {line.at.toLocaleTimeString([], { hour12: false })}
                      </span>
                      <span
                        className={cn(
                          line.kind === "progress" && "text-ink",
                          line.kind === "warning" && "text-ink",
                          line.kind === "error" && "text-ink",
                          line.kind === "success" && "text-ink"
                        )}
                      >
                        {line.message}
                      </span>
                    </li>
                  ))}
                  {running && (
                    <li className="flex items-center gap-2 text-ink">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      working…
                    </li>
                  )}
                </ul>
              )}
              <div ref={logEndRef} />
            </div>

            {result && <ScanResultPanel result={result} />}
          </CardContent>
        </Card>
      </div>

      <ScanHistory scans={initialScans} />
    </div>
  );
}

function Notice({
  tone,
  icon: Icon,
  title,
  children,
}: {
  tone: "danger" | "warning" | "info";
  icon: typeof AlertTriangle;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex gap-3 rounded-3xl border px-5 py-4 text-[13px] leading-relaxed backdrop-blur-md",
        tone === "danger" && "border-accent bg-hover text-ink [&>svg]:text-accent",
        tone === "warning" && "border-ink bg-hover text-ink",
        tone === "info" && "border-line bg-surface text-ink"
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <p className="font-semibold text-ink">{title}</p>
        <p className="mt-0.5 text-ink">{children}</p>
      </div>
    </div>
  );
}

function ScannerToggle({
  checked,
  onChange,
  disabled,
  icon: Icon,
  title,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  icon: typeof Bot;
  title: string;
  description: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3 rounded-2xl border px-3.5 py-3 transition-colors",
        checked
          ? "border-ink bg-hover"
          : "border-line bg-surface hover:bg-hover",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 accent-ink"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="flex items-center gap-1.5 text-xs font-medium text-ink">
          <Icon className="h-3.5 w-3.5 text-ink" />
          {title}
        </span>
        <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{description}</span>
      </span>
    </label>
  );
}

function ScanResultPanel({ result }: { result: ScanResult }) {
  const stats = [
    { label: "Files reviewed", value: result.filesAnalyzed },
    { label: "Dependencies", value: result.dependenciesChecked },
    { label: "Issues found", value: result.findingsTotal },
    { label: "New findings", value: result.findingsNew },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-line bg-surface px-3 py-2.5">
            <p className="text-[10px] uppercase tracking-wider text-muted">{s.label}</p>
            <p className="mt-0.5 text-xl font-semibold text-ink">{s.value.toLocaleString()}</p>
          </div>
        ))}
      </div>

      {result.summary && (
        <p className="rounded-2xl border border-line bg-hover px-4 py-3 text-[12.5px] leading-relaxed text-ink">
          <Bot className="mr-1.5 inline h-3.5 w-3.5 text-ink" />
          {result.summary}
        </p>
      )}

      {result.findings.length === 0 ? (
        <div className="flex items-center gap-2 rounded-2xl border border-ink bg-hover px-4 py-3 text-xs text-ink">
          <CheckCircle2 className="h-4 w-4" />
          {result.findingsTotal > 0
            ? "Everything found is already tracked in your register."
            : "No vulnerabilities detected in the analysed scope."}
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {result.findings.map((f) => {
            const sev = SEVERITY_META[f.severity];
            const src = SOURCE_LABEL[f.source];
            return (
              <li key={f.id}>
                <Link
                  href={`/vulnerabilities?highlight=${f.id}`}
                  className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-hover"
                >
                  <span className={cn("mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold", sev.badgeClass)}>
                    <sev.icon className="h-3 w-3" aria-hidden="true" />
                    {sev.label} {f.cvss_score.toFixed(1)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-ink">{f.title}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[10.5px] text-muted">
                      <src.icon className="h-3 w-3 shrink-0" />
                      {src.label} · {f.affected_component}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ScanHistory({ scans }: { scans: ScanWithProject[] }) {
  const [now] = React.useState(() => Date.now());
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="h-4 w-4 text-ink" />
          Scan history
        </CardTitle>
        <CardDescription>The 30 most recent scans in this workspace.</CardDescription>
      </CardHeader>
      <CardContent>
        {scans.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted">No scans have been run yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Project</th>
                  <th className="px-3 py-2.5">Target</th>
                  <th className="px-3 py-2.5 text-right">Files</th>
                  <th className="px-3 py-2.5 text-right">Deps</th>
                  <th className="px-3 py-2.5 text-right">New / total</th>
                  <th className="px-3 py-2.5">Started</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {scans.map((s) => {
                  // A "running" scan older than 10 minutes was interrupted (e.g. server restart).
                  const stale =
                    s.status === "running" && now - new Date(s.started_at).getTime() > 10 * 60_000;
                  const status = stale ? "failed" : s.status;
                  return (
                    <tr key={s.id} className="text-ink" title={s.error_message ?? s.summary ?? undefined}>
                      <td className="px-3 py-2.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 text-[11px] font-medium",
                            status === "completed" && "text-ink",
                            status === "running" && "text-ink",
                            status === "failed" && "text-ink"
                          )}
                        >
                          {status === "completed" && <CheckCircle2 className="h-3.5 w-3.5" />}
                          {status === "running" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          {status === "failed" && <XCircle className="h-3.5 w-3.5" />}
                          {stale ? "interrupted" : status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-medium text-ink">{s.project?.name ?? "—"}</td>
                      <td className="max-w-[260px] truncate px-3 py-2.5 font-mono text-[11px] text-muted">
                        {s.target}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{s.files_analyzed}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{s.dependencies_checked}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        <Link
                          href={`/vulnerabilities?projectId=${s.project_id}`}
                          className="font-medium link-accent"
                        >
                          {s.findings_new} / {s.findings_total}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-muted">{formatRelativeTime(s.started_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
