import { describe, expect, it } from "vitest";
import { formatDate } from "../src/features/03-problems/format";
import {
  browseInput,
  problemInput,
} from "../src/features/03-problems/schemas";
import { joinedText, strayJoiners } from "./fixtures";

const input = {
  type: "task",
  priority: "normal",
  expectedResult: "It works.",
  technology: " ",
  link: "",
  title: " Fix checkout ",
  description: "One.\r\nTwo.",
  doneWhen: "Works.",
  rewardUsd: "100000",
  category: "website",
};

describe("problem input", () => {
  it("is trimmed, with plain line breaks and a numeric reward", () => {
    expect(problemInput.parse(input)).toMatchObject({
      title: "Fix checkout",
      description: "One.\nTwo.",
      rewardUsd: 100_000,
      technology: null,
      link: null,
    });
  });

  it.each([
    { title: "a".repeat(121) },
    { description: "\u0301\n\u0301" },
    { doneWhen: "a\u202eb" },
    { rewardUsd: "1.5" },
    { rewardUsd: 0 },
    { type: "bug" },
    { priority: "" },
    { expectedResult: "" },
    { link: "http://example.com" },
    { category: "" },
  ])("is refused with %o", (change) => {
    expect(problemInput.safeParse({ ...input, ...change }).success).toBe(false);
  });
});

describe("joiners and variation selectors", () => {
  const parses = (description: string) =>
    problemInput.safeParse({ ...input, description }).success;

  it("are accepted only after a visible character", () => {
    expect(joinedText.filter((text) => !parses(text))).toEqual([]);
    expect(strayJoiners.filter(parses)).toEqual([]);
  });
});

describe("browse filters", () => {
  it("treat blank values as unset and refuse bad cursors", () => {
    expect(browseInput.parse({ category: "", after: "" })).toEqual({});
    expect(browseInput.safeParse({ after: "1),id" }).success).toBe(false);
  });
});

describe("shown date", () => {
  it("is the UTC day and says so", () => {
    expect(formatDate("2027-01-02T00:30:00Z")).toBe("Jan 2, 2027 UTC");
  });
});
