import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FinishAccountForm } from "../src/features/01-accounts/finish-form";
import { ProblemForm } from "../src/features/03-problems/problem-form";
import { problemLimits } from "../src/features/03-problems/schemas";

vi.mock("../src/features/01-accounts/actions", () => ({ completeAccountAction: vi.fn() }));
vi.mock("../src/features/03-problems/actions", () => ({ saveProblemAction: vi.fn() }));

const unpaidJob = {
  title: "t",
  description: "d",
  doneWhen: "w",
  rewardUsd: null,
  category: "website",
  ticket: {
    type: "task",
    priority: "low",
    expectedResult: "e",
    technology: null,
    link: null,
  },
};

describe("fields that depend on another field", () => {
  it("are in the server HTML of the job form", () => {
    const html = renderToStaticMarkup(
      createElement(ProblemForm, {
        heading: "h",
        submitLabel: "s",
        problemId: null,
        values: unpaidJob,
        categories: [],
        types: [],
        priorities: [],
        canBeUnpaid: true,
        limits: problemLimits,
        backHref: "/my-problems",
        backLabel: "b",
      }),
    );
    expect(html).toContain('name="stepsToReproduce"');
    expect(html).toContain('name="rewardUsd"');
  });

  it("are in the server HTML of the finish account form", () => {
    const html = renderToStaticMarkup(createElement(FinishAccountForm));
    expect(html).toContain('name="businessTrade"');
    expect(html).toContain('name="developerTrade"');
  });
});
