/**
 * Software Composition Analysis (SCA): parses lockfiles / pinned manifests and checks every
 * resolved package version against the OSV.dev vulnerability database (aggregates GitHub
 * Security Advisories, PyPA, Go, RustSec, RubySec and more).
 */
import { computeCvss3BaseScore, isValidCvssVector } from "@/lib/security/cvss";
import { mapWithConcurrency } from "@/lib/scanner/github";

export type OsvEcosystem = "npm" | "PyPI" | "Go" | "crates.io" | "RubyGems" | "Packagist";

export interface PackageRef {
  ecosystem: OsvEcosystem;
  name: string;
  version: string;
  manifest: string;
}

export interface DependencyFinding {
  fingerprint: string;
  title: string;
  description: string;
  cvss_score: number;
  cvss_vector: string | null;
  cwe_id: string | null;
  affected_component: string;
  remediation_notes: string;
}

/** Manifest file names we understand, mapped to their parser. */
const MANIFEST_PARSERS: Record<string, (content: string, path: string) => PackageRef[]> = {
  "package-lock.json": parseNpmLock,
  "npm-shrinkwrap.json": parseNpmLock,
  "yarn.lock": parseYarnLock,
  "pnpm-lock.yaml": parsePnpmLock,
  "requirements.txt": parseRequirementsTxt,
  "poetry.lock": (c, p) => parseTomlPackages(c, p, "PyPI"),
  "Pipfile.lock": parsePipfileLock,
  "go.mod": parseGoMod,
  "Cargo.lock": (c, p) => parseTomlPackages(c, p, "crates.io"),
  "Gemfile.lock": parseGemfileLock,
  "composer.lock": parseComposerLock,
};

const IGNORED_DIRS = /(^|\/)(node_modules|vendor|\.git|dist|build|\.next|target|third_party)\//;

export function isDependencyManifest(path: string): boolean {
  if (IGNORED_DIRS.test(path)) return false;
  const base = path.split("/").pop() ?? "";
  return base in MANIFEST_PARSERS || /^requirements[-_.\w]*\.txt$/i.test(base);
}

export function parseManifest(path: string, content: string): PackageRef[] {
  const base = path.split("/").pop() ?? "";
  const parser =
    MANIFEST_PARSERS[base] ??
    (/^requirements[-_.\w]*\.txt$/i.test(base) ? parseRequirementsTxt : undefined);
  if (!parser) return [];
  try {
    return parser(content, path).filter((p) => p.name && p.version);
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Parsers
// ---------------------------------------------------------------------------

export function parseNpmLock(content: string, manifest: string): PackageRef[] {
  const json = JSON.parse(content) as {
    packages?: Record<string, { version?: string; link?: boolean }>;
    dependencies?: Record<string, NpmV1Dep>;
  };
  const out: PackageRef[] = [];
  if (json.packages) {
    for (const [key, meta] of Object.entries(json.packages)) {
      if (!key || meta.link || !meta.version) continue;
      const idx = key.lastIndexOf("node_modules/");
      if (idx === -1) continue;
      out.push({
        ecosystem: "npm",
        name: key.slice(idx + "node_modules/".length),
        version: meta.version,
        manifest,
      });
    }
    return out;
  }
  const walk = (deps: Record<string, NpmV1Dep> | undefined) => {
    for (const [name, dep] of Object.entries(deps ?? {})) {
      if (dep.version && !dep.version.includes(":")) {
        out.push({ ecosystem: "npm", name, version: dep.version, manifest });
      }
      walk(dep.dependencies);
    }
  };
  walk(json.dependencies);
  return out;
}
interface NpmV1Dep {
  version?: string;
  dependencies?: Record<string, NpmV1Dep>;
}

export function parseYarnLock(content: string, manifest: string): PackageRef[] {
  const out: PackageRef[] = [];
  let currentName: string | null = null;
  for (const line of content.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    if (!line.startsWith(" ") && line.trimEnd().endsWith(":")) {
      const firstSpec = line.split(",")[0]!.trim().replace(/:$/, "").replace(/^"|"$/g, "");
      const at = firstSpec.lastIndexOf("@");
      currentName = at > 0 ? firstSpec.slice(0, at) : null;
      if (currentName?.startsWith("__")) currentName = null; // yarn berry metadata
      continue;
    }
    const m = /^\s+version:?\s+"?([^"\s]+)"?/.exec(line);
    if (m && currentName) {
      out.push({ ecosystem: "npm", name: currentName, version: m[1]!, manifest });
      currentName = null;
    }
  }
  return out;
}

export function parsePnpmLock(content: string, manifest: string): PackageRef[] {
  const out: PackageRef[] = [];
  let inPackages = false;
  for (const line of content.split(/\r?\n/)) {
    if (/^\S/.test(line)) {
      inPackages = /^packages:\s*$/.test(line);
      continue;
    }
    if (!inPackages) continue;
    const keyMatch = /^ {2}['"]?([^'"\s][^'"]*?)['"]?:\s*$/.exec(line);
    if (!keyMatch) continue;
    let key = keyMatch[1]!.replace(/\(.*$/, ""); // drop peer suffixes like (react@19)
    if (key.startsWith("/")) key = key.slice(1);
    // v6/v9: name@version ; v5: name/version
    const at = key.lastIndexOf("@");
    if (at > 0) {
      out.push({ ecosystem: "npm", name: key.slice(0, at), version: key.slice(at + 1), manifest });
    } else {
      const slash = key.lastIndexOf("/");
      if (slash > 0) {
        out.push({ ecosystem: "npm", name: key.slice(0, slash), version: key.slice(slash + 1), manifest });
      }
    }
  }
  return out;
}

export function parseRequirementsTxt(content: string, manifest: string): PackageRef[] {
  const out: PackageRef[] = [];
  for (const raw of content.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const m = /^([A-Za-z0-9][A-Za-z0-9._-]*)(?:\[[^\]]*\])?\s*===?\s*([A-Za-z0-9._+!-]+)/.exec(line);
    if (m) out.push({ ecosystem: "PyPI", name: m[1]!, version: m[2]!, manifest });
  }
  return out;
}

export function parsePipfileLock(content: string, manifest: string): PackageRef[] {
  const json = JSON.parse(content) as Record<string, Record<string, { version?: string }>>;
  const out: PackageRef[] = [];
  for (const section of ["default", "develop"]) {
    for (const [name, meta] of Object.entries(json[section] ?? {})) {
      const version = meta.version?.replace(/^==/, "");
      if (version) out.push({ ecosystem: "PyPI", name, version, manifest });
    }
  }
  return out;
}

/** Parses `[[package]]` blocks with `name = "..."` / `version = "..."` (Cargo.lock, poetry.lock). */
export function parseTomlPackages(
  content: string,
  manifest: string,
  ecosystem: OsvEcosystem
): PackageRef[] {
  const out: PackageRef[] = [];
  for (const block of content.split(/^\[\[package\]\]\s*$/m).slice(1)) {
    const name = /^name\s*=\s*"([^"]+)"/m.exec(block)?.[1];
    const version = /^version\s*=\s*"([^"]+)"/m.exec(block)?.[1];
    if (name && version) out.push({ ecosystem, name, version, manifest });
  }
  return out;
}

export function parseGoMod(content: string, manifest: string): PackageRef[] {
  const out: PackageRef[] = [];
  let inRequire = false;
  for (const raw of content.split(/\r?\n/)) {
    const line = raw.replace(/\/\/.*$/, "").trim();
    if (/^require\s*\($/.test(line)) {
      inRequire = true;
      continue;
    }
    if (inRequire && line === ")") {
      inRequire = false;
      continue;
    }
    const m = inRequire
      ? /^(\S+)\s+(v\S+)$/.exec(line)
      : /^require\s+(\S+)\s+(v\S+)$/.exec(line);
    if (m) out.push({ ecosystem: "Go", name: m[1]!, version: m[2]!, manifest });
  }
  return out;
}

export function parseGemfileLock(content: string, manifest: string): PackageRef[] {
  const out: PackageRef[] = [];
  let inSpecs = false;
  for (const line of content.split(/\r?\n/)) {
    if (/^\s{2}specs:\s*$/.test(line)) {
      inSpecs = true;
      continue;
    }
    if (/^\S/.test(line)) inSpecs = false;
    if (!inSpecs) continue;
    const m = /^ {4}([A-Za-z0-9_.-]+) \(([^)\s]+)\)\s*$/.exec(line);
    if (m) {
      const version = m[2]!.replace(/-(x86|x64|arm|aarch|java|universal|mingw|darwin|linux).*$/i, "");
      out.push({ ecosystem: "RubyGems", name: m[1]!, version, manifest });
    }
  }
  return out;
}

export function parseComposerLock(content: string, manifest: string): PackageRef[] {
  const json = JSON.parse(content) as Record<string, Array<{ name?: string; version?: string }>>;
  const out: PackageRef[] = [];
  for (const section of ["packages", "packages-dev"]) {
    for (const pkg of json[section] ?? []) {
      if (pkg.name && pkg.version && !pkg.version.startsWith("dev-")) {
        out.push({
          ecosystem: "Packagist",
          name: pkg.name,
          version: pkg.version.replace(/^v/, ""),
          manifest,
        });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// OSV.dev lookup
// ---------------------------------------------------------------------------

const OSV_API = "https://api.osv.dev/v1";
const MAX_PACKAGES = 5000;
const MAX_ADVISORIES = 400;

interface OsvVulnerability {
  id: string;
  summary?: string;
  details?: string;
  aliases?: string[];
  severity?: Array<{ type: string; score: string }>;
  affected?: Array<{
    package?: { name?: string; ecosystem?: string };
    ranges?: Array<{ events?: Array<Record<string, string>> }>;
  }>;
  database_specific?: { severity?: string; cwe_ids?: string[] };
}

export function dedupePackages(packages: PackageRef[]): PackageRef[] {
  const seen = new Map<string, PackageRef>();
  for (const p of packages) {
    const key = `${p.ecosystem}|${p.name.toLowerCase()}|${p.version}`;
    if (!seen.has(key)) seen.set(key, p);
  }
  return [...seen.values()].slice(0, MAX_PACKAGES);
}

const SEVERITY_FALLBACK_SCORE: Record<string, number> = {
  CRITICAL: 9.5,
  HIGH: 8.0,
  MODERATE: 5.5,
  MEDIUM: 5.5,
  LOW: 2.5,
};

function pickCvss(vuln: OsvVulnerability): { score: number; vector: string | null; estimated: boolean } {
  for (const s of vuln.severity ?? []) {
    if (s.type === "CVSS_V3" && isValidCvssVector(s.score)) {
      const score = computeCvss3BaseScore(s.score);
      if (score !== null) return { score, vector: s.score.trim(), estimated: false };
    }
  }
  const label = vuln.database_specific?.severity?.toUpperCase();
  return {
    score: (label ? SEVERITY_FALLBACK_SCORE[label] : undefined) ?? 5.0,
    vector: null,
    estimated: true,
  };
}

function fixedVersionsFor(vuln: OsvVulnerability, pkg: PackageRef): string[] {
  const fixed = new Set<string>();
  for (const affected of vuln.affected ?? []) {
    if (affected.package?.name?.toLowerCase() !== pkg.name.toLowerCase()) continue;
    for (const range of affected.ranges ?? []) {
      for (const event of range.events ?? []) {
        if (event.fixed) fixed.add(event.fixed);
      }
    }
  }
  return [...fixed];
}

/** Loose numeric version comparison (semver-ish, tolerant of "v" prefixes and suffixes). */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, "").split(/[.+-]/).map((x) => Number.parseInt(x, 10));
  const pb = b.replace(/^v/i, "").split(/[.+-]/).map((x) => Number.parseInt(x, 10));
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const x = Number.isFinite(pa[i]) ? pa[i]! : 0;
    const y = Number.isFinite(pb[i]) ? pb[i]! : 0;
    if (x !== y) return x - y;
  }
  return 0;
}

/** Smallest published fix above the installed version (falls back to all fixes). */
export function pickUpgradeTarget(installed: string, fixed: string[]): string[] {
  const above = fixed
    .filter((f) => compareVersions(f, installed) > 0)
    .sort(compareVersions);
  return above.length > 0 ? [above[0]!] : fixed;
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export async function scanDependencies(
  packages: PackageRef[],
  onProgress?: (message: string) => void
): Promise<DependencyFinding[]> {
  if (packages.length === 0) return [];

  // 1) Batch query: which package versions have known advisories?
  const hits: Array<{ pkg: PackageRef; ids: string[] }> = [];
  for (let i = 0; i < packages.length; i += 1000) {
    const chunk = packages.slice(i, i + 1000);
    const res = await fetch(`${OSV_API}/querybatch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        queries: chunk.map((p) => ({
          package: { name: p.name, ecosystem: p.ecosystem },
          version: p.version,
        })),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`OSV.dev query failed with HTTP ${res.status}`);
    const json = (await res.json()) as { results?: Array<{ vulns?: Array<{ id: string }> }> };
    (json.results ?? []).forEach((r, idx) => {
      const ids = (r.vulns ?? []).map((v) => v.id);
      if (ids.length > 0) hits.push({ pkg: chunk[idx]!, ids });
    });
  }

  const allIds = [...new Set(hits.flatMap((h) => h.ids))];
  const uniqueIds = allIds.slice(0, MAX_ADVISORIES);
  if (uniqueIds.length === 0) return [];
  if (allIds.length > uniqueIds.length) {
    onProgress?.(
      `${allIds.length} advisories matched; importing the first ${MAX_ADVISORIES}. Upgrade dependencies and re-scan to see the rest.`
    );
  }
  onProgress?.(`Fetching ${uniqueIds.length} advisories from OSV.dev`);

  // 2) Fetch advisory details
  const details = new Map<string, OsvVulnerability>();
  await mapWithConcurrency(uniqueIds, 8, async (id) => {
    const res = await fetch(`${OSV_API}/vulns/${encodeURIComponent(id)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) details.set(id, (await res.json()) as OsvVulnerability);
  });

  // 3) Map to findings, collapsing alias duplicates (e.g. GHSA + PYSEC for the same issue)
  const findings = new Map<string, DependencyFinding>();
  for (const { pkg, ids } of hits) {
    const coveredAliases = new Set<string>();
    for (const id of ids) {
      const vuln = details.get(id);
      if (!vuln || coveredAliases.has(id)) continue;
      for (const alias of [vuln.id, ...(vuln.aliases ?? [])]) coveredAliases.add(alias);

      const fingerprint = `dep:${pkg.ecosystem}:${pkg.name.toLowerCase()}:${vuln.id}`;
      const component = `${pkg.ecosystem}: ${pkg.name}@${pkg.version} (${pkg.manifest})`;
      const existing = findings.get(fingerprint);
      if (existing) {
        if (!existing.affected_component.includes(pkg.manifest)) {
          existing.affected_component = clip(`${existing.affected_component}; ${pkg.manifest}`, 240);
        }
        continue;
      }

      const cvss = pickCvss(vuln);
      const cve = (vuln.aliases ?? []).find((a) => a.startsWith("CVE-"));
      const advisoryIds = [vuln.id, ...(vuln.aliases ?? [])].join(", ");
      const fixed = pickUpgradeTarget(pkg.version, fixedVersionsFor(vuln, pkg));
      const cweRaw = vuln.database_specific?.cwe_ids?.[0];
      const cwe = cweRaw && /^CWE-\d{1,5}$/i.test(cweRaw) ? cweRaw.toUpperCase() : null;

      const descriptionParts = [
        vuln.summary ? vuln.summary.trim() : "",
        vuln.details ? clip(vuln.details.trim(), 3500) : "",
        `Detected ${pkg.name}@${pkg.version} in ${pkg.manifest}.`,
        `Advisories: ${advisoryIds}. Source: https://osv.dev/vulnerability/${vuln.id}`,
        cvss.estimated
          ? "No CVSS v3 vector was published; the score is estimated from the advisory's severity rating."
          : "",
      ].filter(Boolean);

      findings.set(fingerprint, {
        fingerprint,
        title: clip(`${cve ?? vuln.id} in ${pkg.name}: ${vuln.summary?.trim() || "known vulnerability"}`, 200),
        description: clip(descriptionParts.join("\n\n"), 5000),
        cvss_score: cvss.score,
        cvss_vector: cvss.vector,
        cwe_id: cwe,
        affected_component: clip(component, 240),
        remediation_notes: fixed.length
          ? `Upgrade ${pkg.name} from ${pkg.version} to ${fixed.join(" / ")} or later, then regenerate ${pkg.manifest.split("/").pop()}.`
          : `No fixed release of ${pkg.name} is published for this advisory yet. Evaluate mitigations, pin to an unaffected version, or replace the package.`,
      });
    }
  }
  return [...findings.values()];
}
