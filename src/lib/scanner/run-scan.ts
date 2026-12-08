import type { SupabaseClient } from "@supabase/supabase-js";
import { classifyCvssSeverity } from "@/lib/security/cvss";
import {
  fetchRepoFile,
  fetchRepoSnapshot,
  mapWithConcurrency,
  parseGitHubRepositoryUrl,
  ScanInputError,
  type RepoSnapshot,
} from "@/lib/scanner/github";
import {
  dedupePackages,
  isDependencyManifest,
  parseManifest,
  scanDependencies,
  type DependencyFinding,
  type PackageRef,
} from "@/lib/scanner/dependencies";
import {
  AiConfigError,
  getAiReviewStatus,
  GROQ_BATCH_CHAR_BUDGET,
  runAiCodeReview,
  type AiFinding,
  type SourceFile,
} from "@/lib/scanner/ai-review";
import type {
  AuthContext,
  Project,
  ScanMode,
  VulnerabilitySeverity,
  VulnerabilitySource,
} from "@/types/database";

export { ScanInputError } from "@/lib/scanner/github";
export { AiConfigError } from "@/lib/scanner/ai-review";

const MAX_FILE_BYTES = 80_000;

// Claude API budget vs. Groq's free tier (~8k tokens/minute, 200k/day shared by all users)
// vs. a local 7B model (slower, smaller context window).
const AI_LIMITS = {
  anthropic: { files: 120, chars: 420_000, fileChars: MAX_FILE_BYTES },
  groq: { files: 10, chars: 36_000, fileChars: GROQ_BATCH_CHAR_BUDGET },
  ollama: { files: 40, chars: 110_000, fileChars: MAX_FILE_BYTES },
} as const;
const MAX_MANIFESTS = 25;

export interface ScanRequest {
  project: Pick<Project, "id" | "name" | "repository_url">;
  mode: ScanMode;
  runDependencies: boolean;
  runAiReview: boolean;
  snippet?: { filename: string; code: string };
}

export interface ScanFindingSummary {
  id: string;
  title: string;
  severity: VulnerabilitySeverity;
  cvss_score: number;
  affected_component: string;
  source: VulnerabilitySource;
}

export interface ScanResult {
  scanId: string;
  target: string;
  filesAnalyzed: number;
  dependenciesChecked: number;
  findingsTotal: number;
  findingsNew: number;
  summary: string;
  warnings: string[];
  findings: ScanFindingSummary[];
}

export type ScanEvent =
  | { type: "progress"; message: string }
  | { type: "warning"; message: string }
  | { type: "done"; result: ScanResult }
  | { type: "error"; message: string };

const SOURCE_EXT =
  /\.(ts|tsx|js|jsx|mjs|cjs|py|go|java|kt|kts|rb|php|cs|rs|scala|swift|sql|vue|svelte|ex|exs|sh)$/i;
const SKIP_PATH =
  /(^|\/)(node_modules|vendor|\.git|dist|build|out|coverage|\.next|target|third_party|__snapshots__|__mocks__|fixtures?|migrations?\/.*\.(js|ts))\//i;
const TEST_PATH = /(^|\/)(__tests__|tests?|spec|e2e|cypress)\/|\.(test|spec|stories)\.[a-z]+$/i;
const GENERATED = /\.(min|bundle|chunk)\.js$|\.d\.ts$|(^|\/)generated\//i;
const HOT_KEYWORDS =
  /(auth|login|session|token|password|crypt|secret|api|route|controller|handler|server|middleware|proxy|upload|file|admin|user|account|payment|sql|query|db|database|model|exec|shell|webhook|redirect|permission|role|config|security)/gi;

function isReviewableSource(path: string, size: number): boolean {
  if (size < 20 || size > MAX_FILE_BYTES) return false;
  if (SKIP_PATH.test(path) || TEST_PATH.test(path) || GENERATED.test(path)) return false;
  if (/^\.github\/workflows\/[^/]+\.ya?ml$/i.test(path)) return true;
  return SOURCE_EXT.test(path);
}

function securityRelevance(path: string): number {
  const hits = path.toLowerCase().match(HOT_KEYWORDS)?.length ?? 0;
  const depth = path.split("/").length;
  const workflow = path.startsWith(".github/workflows/") ? 2 : 0;
  return hits * 3 + workflow - depth * 0.25;
}

function selectSourceFiles(
  snapshot: RepoSnapshot,
  limits: { files: number; chars: number; fileChars: number }
) {
  const candidates = snapshot.files
    .filter((f) => isReviewableSource(f.path, f.size))
    .sort((a, b) => securityRelevance(b.path) - securityRelevance(a.path));

  const chosen: typeof candidates = [];
  let total = 0;
  for (const file of candidates) {
    if (chosen.length >= limits.files) break;
    if (file.size > limits.fileChars || total + file.size > limits.chars) continue;
    chosen.push(file);
    total += file.size;
  }
  return { chosen, skipped: candidates.length - chosen.length };
}

function isMissingMigration(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST204" ||
    error.code === "PGRST205" ||
    (/scans|fingerprint|source/.test(error.message ?? "") &&
      /does not exist|schema cache|could not find/i.test(error.message ?? ""))
  );
}

export const MIGRATION_HINT =
  "The scanning tables are missing. Run supabase/migrations/202612080001_ai_scans.sql in the Supabase SQL Editor, then try again.";

function toErrorMessage(error: unknown): string {
  if (error instanceof ScanInputError || error instanceof AiConfigError) return error.message;
  if (error instanceof Error && /timed? ?out|abort/i.test(error.message)) {
    return "A remote service timed out during the scan. Please try again.";
  }
  if (error instanceof Error && error.message.length < 240) return error.message;
  return "The scan failed unexpectedly. Please try again.";
}

export async function runScan(
  supabase: SupabaseClient,
  auth: AuthContext,
  request: ScanRequest,
  emit: (event: ScanEvent) => void
): Promise<void> {
  const orgId = auth.activeOrganization.id;
  const warnings: string[] = [];
  const warn = (message: string) => {
    warnings.push(message);
    emit({ type: "warning", message });
  };
  const progress = (message: string) => emit({ type: "progress", message });

  const repoRef =
    request.mode === "repository" ? parseGitHubRepositoryUrl(request.project.repository_url) : null;
  if (request.mode === "repository" && !repoRef) {
    emit({
      type: "error",
      message:
        "This project has no GitHub repository URL. Edit the project and add one (https://github.com/owner/repo), or paste code instead.",
    });
    return;
  }

  const initialTarget =
    request.mode === "repository"
      ? `${repoRef!.owner}/${repoRef!.repo}`
      : `Pasted code: ${request.snippet?.filename || "snippet"}`;

  const aiStatus = request.runAiReview ? await getAiReviewStatus() : null;
  const aiLimits = AI_LIMITS[aiStatus?.provider ?? "anthropic"];

  const { data: scanRow, error: scanInsertError } = await supabase
    .from("scans")
    .insert({
      organization_id: orgId,
      project_id: request.project.id,
      mode: request.mode,
      status: "running",
      target: initialTarget,
      started_by: auth.user.id,
      ai_model: aiStatus?.model ?? null,
    })
    .select("id")
    .single<{ id: string }>();

  if (scanInsertError || !scanRow) {
    emit({
      type: "error",
      message: isMissingMigration(scanInsertError)
        ? MIGRATION_HINT
        : "Could not start the scan. Check that you have permission for this project.",
    });
    return;
  }
  const scanId = scanRow.id;

  try {
    // ---------------------------------------------------------------- collect inputs
    let target = initialTarget;
    let commitSha: string | null = null;
    let sourceFiles: SourceFile[] = [];
    let packages: PackageRef[] = [];

    if (request.mode === "repository" && repoRef) {
      progress(`Connecting to github.com/${repoRef.owner}/${repoRef.repo}`);
      const snapshot = await fetchRepoSnapshot(repoRef);
      commitSha = snapshot.commitSha;
      target = `${repoRef.owner}/${repoRef.repo}@${snapshot.defaultBranch} (${snapshot.commitSha.slice(0, 7)})`;
      progress(`Indexed ${snapshot.files.length.toLocaleString()} files on ${snapshot.defaultBranch}`);
      if (snapshot.truncated) warn("The repository tree is very large; GitHub returned a partial file list.");

      if (request.runDependencies) {
        const manifests = snapshot.files.filter((f) => isDependencyManifest(f.path)).slice(0, MAX_MANIFESTS);
        if (manifests.length === 0) {
          warn("No lockfiles found (package-lock.json, yarn.lock, pnpm-lock.yaml, requirements.txt, go.mod, Cargo.lock, Gemfile.lock, composer.lock, poetry.lock). Dependency scan skipped.");
        } else {
          progress(`Reading ${manifests.length} dependency manifest${manifests.length === 1 ? "" : "s"}`);
          const contents = await mapWithConcurrency(manifests, 6, (m) => fetchRepoFile(snapshot, m.path));
          manifests.forEach((m, i) => {
            const content = contents[i];
            if (content) packages.push(...parseManifest(m.path, content));
          });
        }
      }

      if (request.runAiReview) {
        const { chosen, skipped } = selectSourceFiles(snapshot, aiLimits);
        if (chosen.length === 0) {
          warn("No reviewable source files were found for AI analysis.");
        } else {
          progress(`Fetching ${chosen.length} security-relevant source files for AI review`);
          const contents = await mapWithConcurrency(chosen, 8, (f) => fetchRepoFile(snapshot, f.path));
          sourceFiles = chosen
            .map((f, i) => ({ path: f.path, content: contents[i] ?? "" }))
            .filter((f) => f.content.trim().length > 0);
          if (skipped > 0) {
            warn(`${skipped} lower-priority source files were not sent to AI review to keep the scan within budget.`);
          }
        }
      }
    } else if (request.snippet) {
      const filename = request.snippet.filename || "snippet.txt";
      sourceFiles = [{ path: filename, content: request.snippet.code }];
      if (request.runDependencies && isDependencyManifest(filename)) {
        packages = parseManifest(filename, request.snippet.code);
      }
    }

    packages = dedupePackages(packages);

    // ------------------------------------------------------------- existing state
    const { data: existingRows, error: existingError } = await supabase
      .from("vulnerabilities")
      .select("title, affected_component, fingerprint, source, status")
      .eq("project_id", request.project.id)
      .eq("organization_id", orgId);
    if (existingError) {
      throw isMissingMigration(existingError) ? new ScanInputError(MIGRATION_HINT) : new Error("Failed to load existing findings.");
    }
    const existing = (existingRows ?? []) as Array<{
      title: string;
      affected_component: string;
      fingerprint: string | null;
      source: VulnerabilitySource;
      status: string;
    }>;
    const knownFingerprints = new Set(existing.map((r) => r.fingerprint).filter(Boolean));
    const knownAi = existing
      .filter((r) => r.source === "ai_code_review")
      .map((r) => ({ title: r.title, affected_component: r.affected_component }));

    // ---------------------------------------------------------------- run scanners
    const [depResult, aiResult] = await Promise.allSettled([
      request.runDependencies && packages.length > 0
        ? (progress(`Checking ${packages.length.toLocaleString()} package versions against OSV.dev`),
          scanDependencies(packages, progress))
        : Promise.resolve([] as DependencyFinding[]),
      request.runAiReview && sourceFiles.length > 0
        ? (progress(
            `AI review started with ${aiStatus?.model ?? "AI"} on ${sourceFiles.length} file${sourceFiles.length === 1 ? "" : "s"}${
              aiStatus?.provider === "ollama"
                ? " (running locally on this computer; this can take a few minutes)"
                : aiStatus?.provider === "groq"
                  ? " (free hosted AI; files are sent in small batches to stay within free limits)"
                  : ""
            }`
          ),
          runAiCodeReview(
            sourceFiles,
            { projectName: request.project.name, repository: repoRef ? `${repoRef.owner}/${repoRef.repo}` : null },
            knownAi,
            progress
          ))
        : Promise.resolve({ summary: "", findings: [] as AiFinding[], batches: 0, notes: [] as string[] }),
    ]);

    const depFindings = depResult.status === "fulfilled" ? depResult.value : [];
    if (depResult.status === "rejected") warn(`Dependency scan failed: ${toErrorMessage(depResult.reason)}`);

    const aiFindings = aiResult.status === "fulfilled" ? aiResult.value.findings : [];
    const aiSummary = aiResult.status === "fulfilled" ? aiResult.value.summary : "";
    if (aiResult.status === "fulfilled") aiResult.value.notes.forEach(warn);
    if (aiResult.status === "rejected") warn(`AI review failed: ${toErrorMessage(aiResult.reason)}`);

    if (depResult.status === "rejected" && aiResult.status === "rejected") {
      throw new ScanInputError(warnings.join(" "));
    }

    // ---------------------------------------------------------------- persist
    const tagged = [
      ...depFindings.map((f) => ({ ...f, source: "dependency_scan" as const })),
      ...aiFindings.map((f) => ({ ...f, source: "ai_code_review" as const })),
    ];
    const fresh = tagged.filter((f) => !knownFingerprints.has(f.fingerprint));
    progress(
      `Found ${tagged.length} issue${tagged.length === 1 ? "" : "s"}; ${fresh.length} new. Saving to the vulnerability register`
    );

    const saved: ScanFindingSummary[] = [];
    const now = new Date().toISOString();
    for (let i = 0; i < fresh.length; i += 50) {
      const chunk = fresh.slice(i, i + 50);
      const { data, error } = await supabase
        .from("vulnerabilities")
        .insert(
          chunk.map((f) => ({
            organization_id: orgId,
            project_id: request.project.id,
            title: f.title,
            description: f.description,
            severity: classifyCvssSeverity(f.cvss_score),
            cvss_score: f.cvss_score,
            cvss_vector: f.cvss_vector,
            cwe_id: f.cwe_id,
            status: "open",
            affected_component: f.affected_component,
            reported_by: auth.user.id,
            discovered_at: now,
            remediation_notes: f.remediation_notes,
            source: f.source,
            scan_id: scanId,
            fingerprint: f.fingerprint,
          }))
        )
        .select("id, title, severity, cvss_score, affected_component, source");
      if (error) {
        throw isMissingMigration(error) ? new ScanInputError(MIGRATION_HINT) : new Error("Failed to save findings.");
      }
      for (const row of (data ?? []) as ScanFindingSummary[]) {
        saved.push({ ...row, cvss_score: Number(row.cvss_score) });
      }
    }

    const summary =
      aiSummary ||
      (request.runDependencies
        ? `Checked ${packages.length} dependencies; ${depFindings.length} known advisories matched.`
        : "");

    await supabase
      .from("scans")
      .update({
        status: "completed",
        target,
        commit_sha: commitSha,
        files_analyzed: sourceFiles.length,
        dependencies_checked: packages.length,
        findings_total: tagged.length,
        findings_new: saved.length,
        summary: summary.slice(0, 4000),
        error_message: warnings.length ? warnings.join(" ").slice(0, 2000) : null,
        completed_at: new Date().toISOString(),
      })
      .eq("id", scanId);

    const severityRank: Record<VulnerabilitySeverity, number> = {
      critical: 0,
      high: 1,
      medium: 2,
      low: 3,
      informational: 4,
    };
    saved.sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || b.cvss_score - a.cvss_score);

    emit({
      type: "done",
      result: {
        scanId,
        target,
        filesAnalyzed: sourceFiles.length,
        dependenciesChecked: packages.length,
        findingsTotal: tagged.length,
        findingsNew: saved.length,
        summary,
        warnings,
        findings: saved,
      },
    });
  } catch (error) {
    const message = toErrorMessage(error);
    if (!(error instanceof ScanInputError) && !(error instanceof AiConfigError)) {
      console.error("[SCAN] failed", error);
    }
    await supabase
      .from("scans")
      .update({ status: "failed", error_message: message, completed_at: new Date().toISOString() })
      .eq("id", scanId);
    emit({ type: "error", message });
  }
}
