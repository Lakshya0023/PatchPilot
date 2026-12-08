import type { VulnerabilitySeverity } from "@/types/database";

/**
 * Maps a numeric CVSS v3.x base score (0.0 - 10.0) to its qualitative severity rating
 * per the FIRST CVSS v3.1 qualitative severity rating scale:
 * - 0.0: Informational (None)
 * - 0.1 - 3.9: Low
 * - 4.0 - 6.9: Medium
 * - 7.0 - 8.9: High
 * - 9.0 - 10.0: Critical
 *
 * NOTE: A numeric score alone is a triage aid and does NOT constitute a complete
 * CVSS assessment, which requires evaluating the full Base, Temporal, and
 * Environmental metric vectors in context.
 */
export function classifyCvssSeverity(score: number): VulnerabilitySeverity {
  if (!Number.isFinite(score) || score < 0 || score > 10) {
    throw new RangeError("CVSS score must be a finite number between 0.0 and 10.0");
  }
  const rounded = Math.round(score * 10) / 10;
  if (rounded === 0) return "informational";
  if (rounded <= 3.9) return "low";
  if (rounded <= 6.9) return "medium";
  if (rounded <= 8.9) return "high";
  return "critical";
}

export function isCvssScoreAlignedWithSeverity(
  score: number,
  severity: VulnerabilitySeverity
): boolean {
  return classifyCvssSeverity(score) === severity;
}

const CVSS_V3_VECTOR_REGEX =
  /^CVSS:3\.[01]\/AV:[NALP]\/AC:[LH]\/PR:[NLH]\/UI:[NR]\/S:[UC]\/C:[NLH]\/I:[NLH]\/A:[NLH](?:\/[A-Z]+:[A-Z0-9]+)*$/;

export function isValidCvssVector(vector: string): boolean {
  return CVSS_V3_VECTOR_REGEX.test(vector.trim());
}

export const CVSS_GUIDANCE_NOTE =
  "CVSS v3.1 qualitative bands map numeric scores for triage only. Full risk assessment requires context across exploitability, blast radius, compensating controls, and a complete CVSS vector.";

const CVSS_WEIGHTS = {
  AV: { N: 0.85, A: 0.62, L: 0.55, P: 0.2 },
  AC: { L: 0.77, H: 0.44 },
  UI: { N: 0.85, R: 0.62 },
  CIA: { H: 0.56, L: 0.22, N: 0 },
} as const;

/** CVSS v3.1 "Roundup" (Appendix A): smallest one-decimal number >= input, float-safe. */
function cvssRoundUp(value: number): number {
  const intInput = Math.round(value * 100000);
  if (intInput % 10000 === 0) return intInput / 100000;
  return (Math.floor(intInput / 10000) + 1) / 10;
}

/**
 * Computes the CVSS v3.x base score from a vector string using the official
 * FIRST v3.1 equations. Returns null for malformed vectors.
 */
export function computeCvss3BaseScore(vector: string): number | null {
  const trimmed = vector.trim();
  if (!isValidCvssVector(trimmed)) return null;

  const metrics = new Map<string, string>();
  for (const part of trimmed.split("/").slice(1)) {
    const [key, val] = part.split(":");
    if (key && val && !metrics.has(key)) metrics.set(key, val);
  }

  const scopeChanged = metrics.get("S") === "C";
  const av = CVSS_WEIGHTS.AV[metrics.get("AV") as keyof typeof CVSS_WEIGHTS.AV];
  const ac = CVSS_WEIGHTS.AC[metrics.get("AC") as keyof typeof CVSS_WEIGHTS.AC];
  const ui = CVSS_WEIGHTS.UI[metrics.get("UI") as keyof typeof CVSS_WEIGHTS.UI];
  const prRaw = metrics.get("PR");
  const pr =
    prRaw === "N" ? 0.85 : prRaw === "L" ? (scopeChanged ? 0.68 : 0.62) : scopeChanged ? 0.5 : 0.27;
  const c = CVSS_WEIGHTS.CIA[metrics.get("C") as keyof typeof CVSS_WEIGHTS.CIA];
  const i = CVSS_WEIGHTS.CIA[metrics.get("I") as keyof typeof CVSS_WEIGHTS.CIA];
  const a = CVSS_WEIGHTS.CIA[metrics.get("A") as keyof typeof CVSS_WEIGHTS.CIA];

  const iss = 1 - (1 - c) * (1 - i) * (1 - a);
  const impact = scopeChanged
    ? 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15)
    : 6.42 * iss;
  const exploitability = 8.22 * av * ac * pr * ui;

  if (impact <= 0) return 0;
  const raw = scopeChanged
    ? Math.min(1.08 * (impact + exploitability), 10)
    : Math.min(impact + exploitability, 10);
  return cvssRoundUp(raw);
}
