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
