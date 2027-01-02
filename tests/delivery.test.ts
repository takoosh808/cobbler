import { createClient } from "@supabase/supabase-js";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  acceptWorkWith,
  requestChangesWith,
  submitWorkWith,
} from "../src/features/05-delivery/jobs";
import { jobRow } from "../src/features/05-delivery/rows";
import { submissionInput } from "../src/features/05-delivery/schemas";
import type { Database } from "../src/shared/database.types";
import { PaymentStatus } from "../src/shared/ui/payment-status";

const offline = createClient<Database>("http://127.0.0.1:1", "k", {
  auth: { persistSession: false, autoRefreshToken: false },
});

const person = { display_name: "Sam" };

const row = {
  id: "9f8d0c1e-6a53-4f1b-9d6e-0a9a4c3b2d11",
  ordinal: 1,
  problem_id: "9f8d0c1e-6a53-4f1b-9d6e-0a9a4c3b2d12",
  business_id: "9f8d0c1e-6a53-4f1b-9d6e-0a9a4c3b2d13",
  developer_id: "9f8d0c1e-6a53-4f1b-9d6e-0a9a4c3b2d14",
  picked_at: "2027-01-01T00:00:00Z",
  title: "Fix",
  problem: {
    ticket_number: 100001,
    reward_usd: 5,
    done_when: "Works.",
    is_direct: false,
  },
  business: person,
  developer: person,
  revision: 2,
  submission_link: "https://example.com/1",
  submission_notes: "Done.",
  deadline_at: "2027-01-15T00:00:00Z",
  is_overdue: false,
};

const good = { revision: 0, link: "https://example.com", notes: "Done." };

describe("delivery input", () => {
  it.each([
    ["link", { link: "" }],
    ["link", { link: "http://example.com" }],
    ["link", { link: `https://example.com/${"a".repeat(481)}` }],
    ["notes", { notes: " " }],
    ["notes", { notes: "a".repeat(2001) }],
  ])("names the %s field for %j", async (field, change) => {
    const input = { ...good, ...change };
    expect(await submitWorkWith(offline, row.id, input)).toHaveProperty([
      "error",
      "fields",
      field,
    ]);
  });

  it("requires a note and the revision that was reviewed", async () => {
    expect(
      await requestChangesWith(offline, row.id, { revision: "1", note: "" }),
    ).toHaveProperty(["error", "fields", "note"]);
    expect(
      await acceptWorkWith(offline, row.id, { revision: "0" }),
    ).toHaveProperty(["error", "fields", "revision"]);
  });

  it("accepts long links beyond the website limit", () => {
    const link = `https://example.com/${"a".repeat(480)}`;
    expect(submissionInput.parse({ ...good, link }).link).toBe(link);
  });
});

const unconfirmed = {
  business_confirmed_at: null,
  developer_confirmed_at: null,
};

describe("a job row", () => {
  it.each([
    [{ state: "submitted" }, { submission_link: null }],
    [{ state: "changes-requested", feedback: "No." }, { feedback: null }],
    [
      { state: "completed", completed_at: row.picked_at, ...unconfirmed },
      { completed_at: null },
    ],
    [{ state: "accepted", ...unconfirmed }, { deadline_at: null }],
    [
      { state: "cancelled", cancelled_at: row.picked_at, feedback: "No." },
      { feedback: null },
    ],
  ])("is accepted as %j and rejected with %j", (valid, broken) => {
    expect(jobRow.safeParse({ ...row, ...valid }).success).toBe(true);
    expect(jobRow.safeParse({ ...row, ...valid, ...broken }).success).toBe(
      false,
    );
  });
});

describe("payment past its deadline", () => {
  it("no longer asks either side to confirm", () => {
    const shown = renderToStaticMarkup(
      createElement(PaymentStatus, {
        viewer: "developer",
        confirmedBy: "business",
        window: "passed",
      }),
    );
    expect(shown).toContain("You cannot confirm now");
    expect(shown).not.toContain("Confirm after");
  });
});
