import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ProblemForm } from "../src/features/03-problems/problem-form";
import { problemLimits } from "../src/features/03-problems/schemas";
import type { OwnApplication } from "../src/features/04-applications/applications";
import { outcome } from "../src/features/04-applications/outcome";

vi.mock("../src/features/03-problems/actions", () => ({ saveProblemAction: vi.fn() }));

const sent = (completed: boolean): OwnApplication => ({
  problemId: { kind: "problem", value: "p" },
  developerId: { kind: "account", value: "d" },
  message: "m",
  appliedAt: "2027-01-01T00:00:00Z",
  job: { id: { kind: "job", value: "j" }, cancelled: false, completed },
  problem: {
    title: "t",
    direct: true,
    ticketNumber: 100000,
    rewardUsd: 90,
    state: { status: "closed", closedAt: "2027-01-01T00:00:00Z", taken: true },
  },
});

describe("a sent job", () => {
  it("is described on the send form as fixed once sent", () => {
    const html = renderToStaticMarkup(
      createElement(ProblemForm, {
        heading: "h",
        submitLabel: "s",
        problemId: null,
        send: vi.fn(),
        categories: [],
        types: [],
        priorities: [],
        limits: problemLimits,
        backHref: "/my-problems",
        backLabel: "b",
      }),
    );
    expect(html.match(/after you send the job/g)).toHaveLength(3);
    expect(html).not.toContain("developer applies");
  });

  it("is no longer shown as accepted once completed", () => {
    expect(outcome(sent(false)).label).toBe("You accepted this job");
    expect(outcome(sent(true)).label).toBe("Job completed");
  });
});
