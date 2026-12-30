import { describe, expect, it } from "vitest";
import {
  reportInput,
  reportLimits,
  reportReasons,
} from "../src/features/06-moderation/schemas";

const report = { reason: reportReasons[0], details: "Asks for free work." };

describe("report input", () => {
  it("takes a known reason and visible text within the limit", () => {
    const accepts = (change: object) =>
      reportInput.safeParse({ ...report, ...change }).success;

    expect(accepts({ details: "a".repeat(reportLimits.details) })).toBe(true);
    for (const change of [
      { reason: "" },
      { details: "  " },
      { details: "a\u202eb" },
      { details: "a".repeat(reportLimits.details + 1) },
    ]) {
      expect(accepts(change)).toBe(false);
    }
  });
});
