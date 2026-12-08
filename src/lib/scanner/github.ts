/**
 * Minimal, read-only GitHub client used by the scanner.
 *
 * Security notes:
 *  - Only ever talks to the fixed host api.github.com (no user-controlled hosts => no SSRF).
 *  - owner/repo are validated against GitHub's allowed character set before use.
 *  - GITHUB_TOKEN (optional) is only sent to api.github.com.
 */

const GITHUB_API = "https://api.github.com";
const OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;

export class ScanInputError extends Error {}

export interface GitHubRepoRef {
  owner: string;
  repo: string;
}

export interface RepoTreeFile {
  path: string;
  size: number;
}

export interface RepoSnapshot {
  ref: GitHubRepoRef;
  defaultBranch: string;
  commitSha: string;
  files: RepoTreeFile[];
  truncated: boolean;
  isPrivate: boolean;
}

export function parseGitHubRepositoryUrl(url: string | null | undefined): GitHubRepoRef | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  const host = parsed.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") return null;

  const [owner, rawRepo] = parsed.pathname.split("/").filter(Boolean);
  if (!owner || !rawRepo) return null;
  const repo = rawRepo.replace(/\.git$/i, "");
  if (!OWNER_RE.test(owner) || !REPO_RE.test(repo) || repo === "." || repo === "..") {
    return null;
  }
  return { owner, repo };
}

function githubHeaders(accept = "application/vnd.github+json"): HeadersInit {
  const headers: Record<string, string> = {
    Accept: accept,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "PatchPilot-Scanner",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function githubFetch(path: string, accept?: string): Promise<Response> {
  const res = await fetch(`${GITHUB_API}${path}`, {
    headers: githubHeaders(accept),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  return res;
}

async function explainGitHubError(res: Response, ref: GitHubRepoRef): Promise<never> {
  const name = `${ref.owner}/${ref.repo}`;
  if (res.status === 404) {
    throw new ScanInputError(
      process.env.GITHUB_TOKEN
        ? `Repository ${name} was not found, or the configured GITHUB_TOKEN cannot access it.`
        : `Repository ${name} was not found. If it is private, add a GITHUB_TOKEN with read access to .env.local.`
    );
  }
  if (res.status === 401) {
    throw new ScanInputError("GitHub rejected the configured GITHUB_TOKEN. Check that it is valid.");
  }
  if (res.status === 403 || res.status === 429) {
    throw new ScanInputError(
      "GitHub API rate limit reached. Add a GITHUB_TOKEN to .env.local for higher limits, or retry later."
    );
  }
  throw new Error(`GitHub API responded with HTTP ${res.status}`);
}

export async function fetchRepoSnapshot(ref: GitHubRepoRef): Promise<RepoSnapshot> {
  const base = `/repos/${encodeURIComponent(ref.owner)}/${encodeURIComponent(ref.repo)}`;

  const repoRes = await githubFetch(base);
  if (!repoRes.ok) await explainGitHubError(repoRes, ref);
  const repoJson = (await repoRes.json()) as { default_branch?: string; private?: boolean };
  const defaultBranch = repoJson.default_branch || "main";

  const commitRes = await githubFetch(`${base}/commits/${encodeURIComponent(defaultBranch)}`);
  if (!commitRes.ok) await explainGitHubError(commitRes, ref);
  const commitJson = (await commitRes.json()) as { sha?: string };
  const commitSha = commitJson.sha;
  if (!commitSha || !/^[0-9a-f]{40}$/i.test(commitSha)) {
    throw new Error("GitHub returned an unexpected commit reference.");
  }

  const treeRes = await githubFetch(`${base}/git/trees/${commitSha}?recursive=1`);
  if (!treeRes.ok) await explainGitHubError(treeRes, ref);
  const treeJson = (await treeRes.json()) as {
    truncated?: boolean;
    tree?: Array<{ path?: string; type?: string; size?: number }>;
  };

  const files: RepoTreeFile[] = (treeJson.tree ?? [])
    .filter((n) => n.type === "blob" && typeof n.path === "string")
    .map((n) => ({ path: n.path as string, size: n.size ?? 0 }));

  return {
    ref,
    defaultBranch,
    commitSha,
    files,
    truncated: Boolean(treeJson.truncated),
    isPrivate: Boolean(repoJson.private),
  };
}

export async function fetchRepoFile(
  snapshot: RepoSnapshot,
  path: string
): Promise<string | null> {
  const { owner, repo } = snapshot.ref;
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  const res = await githubFetch(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${snapshot.commitSha}`,
    "application/vnd.github.raw"
  );
  if (!res.ok) return null;
  const text = await res.text();
  // Skip binary-looking content
  if (text.includes("\u0000")) return null;
  return text;
}

/** Runs async tasks with bounded concurrency, preserving input order. */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index] as T, index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}
