import { describe, expect, it } from "vitest";
import { computeCvss3BaseScore } from "@/lib/security/cvss";
import {
  dedupePackages,
  isDependencyManifest,
  parseManifest,
} from "@/lib/scanner/dependencies";
import { parseGitHubRepositoryUrl } from "@/lib/scanner/github";
import { batchFiles } from "@/lib/scanner/ai-review";

describe("CVSS v3.1 base score calculator", () => {
  it.each([
    ["CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H", 9.8],
    ["CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H", 10.0],
    ["CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N", 6.1],
    ["CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N", 6.5],
    ["CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H", 7.8],
    ["CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:N/A:N", 5.9],
    ["CVSS:3.1/AV:P/AC:H/PR:H/UI:R/S:U/C:L/I:N/A:N", 1.6],
    ["CVSS:3.0/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N", 0],
  ])("%s => %d", (vector, expected) => {
    expect(computeCvss3BaseScore(vector)).toBe(expected);
  });

  it("rejects malformed vectors", () => {
    expect(computeCvss3BaseScore("CVSS:3.1/AV:X")).toBeNull();
    expect(computeCvss3BaseScore("not a vector")).toBeNull();
  });
});

describe("GitHub repository URL parsing", () => {
  it("accepts standard repository URLs", () => {
    expect(parseGitHubRepositoryUrl("https://github.com/vercel/next.js")).toEqual({ owner: "vercel", repo: "next.js" });
    expect(parseGitHubRepositoryUrl("https://github.com/acme/api.git")).toEqual({ owner: "acme", repo: "api" });
    expect(parseGitHubRepositoryUrl("https://github.com/acme/api/tree/main/src")).toEqual({ owner: "acme", repo: "api" });
  });

  it("rejects non-GitHub hosts and malformed paths", () => {
    expect(parseGitHubRepositoryUrl("https://gitlab.com/a/b")).toBeNull();
    expect(parseGitHubRepositoryUrl("https://github.com.evil.io/a/b")).toBeNull();
    expect(parseGitHubRepositoryUrl("https://github.com/onlyowner")).toBeNull();
    expect(parseGitHubRepositoryUrl("javascript:alert(1)")).toBeNull();
    expect(parseGitHubRepositoryUrl(null)).toBeNull();
  });
});

describe("dependency manifest parsers", () => {
  it("detects manifests but ignores vendored copies", () => {
    expect(isDependencyManifest("package-lock.json")).toBe(true);
    expect(isDependencyManifest("services/api/requirements-dev.txt")).toBe(true);
    expect(isDependencyManifest("node_modules/x/package-lock.json")).toBe(false);
    expect(isDependencyManifest("package.json")).toBe(false);
  });

  it("parses npm lockfile v3 including nested and scoped packages", () => {
    const lock = JSON.stringify({
      lockfileVersion: 3,
      packages: {
        "": { name: "app" },
        "node_modules/lodash": { version: "4.17.20" },
        "node_modules/@babel/core": { version: "7.20.0" },
        "node_modules/a/node_modules/minimist": { version: "1.2.0" },
        "node_modules/local": { link: true },
      },
    });
    const pkgs = parseManifest("package-lock.json", lock);
    expect(pkgs.map((p) => `${p.name}@${p.version}`)).toEqual([
      "lodash@4.17.20",
      "@babel/core@7.20.0",
      "minimist@1.2.0",
    ]);
    expect(pkgs.every((p) => p.ecosystem === "npm")).toBe(true);
  });

  it("parses yarn v1 and berry lockfiles", () => {
    const v1 = `# yarn lockfile v1\n\n"@types/node@^20.0.0", "@types/node@^20.1.0":\n  version "20.4.1"\n  resolved "x"\n\nlodash@^4.17.0:\n  version "4.17.21"\n`;
    expect(parseManifest("yarn.lock", v1).map((p) => `${p.name}@${p.version}`)).toEqual([
      "@types/node@20.4.1",
      "lodash@4.17.21",
    ]);
    const berry = `__metadata:\n  version: 6\n\n"axios@npm:^1.0.0":\n  version: 1.6.0\n`;
    expect(parseManifest("yarn.lock", berry).map((p) => `${p.name}@${p.version}`)).toEqual(["axios@1.6.0"]);
  });

  it("parses pnpm lockfiles (v6/v9)", () => {
    const lock = `lockfileVersion: '9.0'\n\npackages:\n\n  '@scope/pkg@1.2.3':\n    resolution: {}\n\n  react-dom@19.0.0(react@19.0.0):\n    resolution: {}\n\nsnapshots:\n\n  ignored@1.0.0:\n    dependencies: {}\n`;
    expect(parseManifest("pnpm-lock.yaml", lock).map((p) => `${p.name}@${p.version}`)).toEqual([
      "@scope/pkg@1.2.3",
      "react-dom@19.0.0",
    ]);
  });

  it("parses pinned Python requirements only", () => {
    const req = `django==3.2.0  # pinned\nrequests>=2.0\nPyYAML[ssl]==5.3.1\n-r other.txt\n`;
    expect(parseManifest("requirements.txt", req).map((p) => `${p.name}@${p.version}`)).toEqual([
      "django@3.2.0",
      "PyYAML@5.3.1",
    ]);
  });

  it("parses go.mod, Cargo.lock, Gemfile.lock and composer.lock", () => {
    const gomod = `module x\n\nrequire github.com/a/b v1.0.0\nrequire (\n\tgolang.org/x/net v0.7.0 // indirect\n)\n`;
    expect(parseManifest("go.mod", gomod).map((p) => `${p.name}@${p.version}`)).toEqual([
      "github.com/a/b@v1.0.0",
      "golang.org/x/net@v0.7.0",
    ]);

    const cargo = `version = 3\n\n[[package]]\nname = "serde"\nversion = "1.0.100"\n\n[[package]]\nname = "tokio"\nversion = "1.0.0"\n`;
    expect(parseManifest("Cargo.lock", cargo).map((p) => `${p.ecosystem}:${p.name}@${p.version}`)).toEqual([
      "crates.io:serde@1.0.100",
      "crates.io:tokio@1.0.0",
    ]);

    const gem = `GEM\n  remote: https://rubygems.org/\n  specs:\n    rails (6.1.0)\n      actionpack (= 6.1.0)\n    nokogiri (1.13.0-x86_64-linux)\n\nPLATFORMS\n  ruby\n`;
    expect(parseManifest("Gemfile.lock", gem).map((p) => `${p.name}@${p.version}`)).toEqual([
      "rails@6.1.0",
      "nokogiri@1.13.0",
    ]);

    const composer = JSON.stringify({
      packages: [{ name: "guzzlehttp/guzzle", version: "v7.4.0" }],
      "packages-dev": [{ name: "x/y", version: "dev-main" }],
    });
    expect(parseManifest("composer.lock", composer).map((p) => `${p.name}@${p.version}`)).toEqual([
      "guzzlehttp/guzzle@7.4.0",
    ]);
  });

  it("returns nothing for malformed input instead of throwing", () => {
    expect(parseManifest("package-lock.json", "{not json")).toEqual([]);
  });

  it("de-duplicates identical package versions across manifests", () => {
    const pkgs = dedupePackages([
      { ecosystem: "npm", name: "Lodash", version: "4.17.20", manifest: "a/package-lock.json" },
      { ecosystem: "npm", name: "lodash", version: "4.17.20", manifest: "b/package-lock.json" },
      { ecosystem: "npm", name: "lodash", version: "4.17.21", manifest: "b/package-lock.json" },
    ]);
    expect(pkgs).toHaveLength(2);
  });
});

describe("AI review batching", () => {
  it("packs files into budgeted batches without splitting a file", () => {
    const files = [
      { path: "a.ts", content: "x".repeat(60) },
      { path: "b.ts", content: "x".repeat(60) },
      { path: "c.ts", content: "x".repeat(500) },
    ];
    const batches = batchFiles(files, 200);
    expect(batches.map((b) => b.map((f) => f.path))).toEqual([["a.ts"], ["b.ts"], ["c.ts"]]);
    expect(batchFiles(files, 10_000)).toHaveLength(1);
  });
});

describe("upgrade target selection", () => {
  it("recommends the nearest fixed release above the installed version", async () => {
    const { pickUpgradeTarget } = await import("@/lib/scanner/dependencies");
    expect(pickUpgradeTarget("3.2.6", ["2.6.9", "3.1.0", "3.2.7", "4.3.1"])).toEqual(["3.2.7"]);
    expect(pickUpgradeTarget("1.10.0", ["1.9.5", "1.10.2"])).toEqual(["1.10.2"]);
    expect(pickUpgradeTarget("9.0.0", ["1.0.0"])).toEqual(["1.0.0"]);
  });
});
