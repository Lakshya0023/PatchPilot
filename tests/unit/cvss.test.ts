import { describe, expect, it } from "vitest";
import {
  classifyCvssSeverity,
  isCvssScoreAlignedWithSeverity,
  isValidCvssVector,
} from "@/lib/security/cvss";

describe("CVSS severity classification and vector validation", () => {
  it("maps CVSS v3.1 score boundaries to qualitative bands", () => {
    expect(classifyCvssSeverity(0.0)).toBe("informational");
    expect(classifyCvssSeverity(0.1)).toBe("low");
    expect(classifyCvssSeverity(3.9)).toBe("low");
    expect(classifyCvssSeverity(4.0)).toBe("medium");
    expect(classifyCvssSeverity(6.9)).toBe("medium");
    expect(classifyCvssSeverity(7.0)).toBe("high");
    expect(classifyCvssSeverity(8.9)).toBe("high");
    expect(classifyCvssSeverity(9.0)).toBe("critical");
    expect(classifyCvssSeverity(10.0)).toBe("critical");
  });

  it("throws on invalid or out-of-range CVSS scores", () => {
    expect(() => classifyCvssSeverity(-0.1)).toThrow(RangeError);
    expect(() => classifyCvssSeverity(10.1)).toThrow(RangeError);
    expect(() => classifyCvssSeverity(Number.NaN)).toThrow(RangeError);
  });

  it("detects alignment vs divergence between score and severity", () => {
    expect(isCvssScoreAlignedWithSeverity(9.8, "critical")).toBe(true);
    expect(isCvssScoreAlignedWithSeverity(9.8, "low")).toBe(false);
  });

  it("validates CVSS v3.x vector strings", () => {
    expect(
      isValidCvssVector("CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H")
    ).toBe(true);
    expect(isValidCvssVector("CVSS:3.1/INVALID")).toBe(false);
    expect(isValidCvssVector("9.8")).toBe(false);
  });
});
