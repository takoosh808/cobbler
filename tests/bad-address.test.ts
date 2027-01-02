import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { refreshSession } from "../src/shared/supabase/proxy";

async function rewrittenTo(path: string) {
  const response = await refreshSession(
    new NextRequest(`http://localhost${path}`),
  );
  return response.headers.get("x-middleware-rewrite");
}

describe("malformed address", () => {
  it.each(["/problems/%E0%A4%A", "/neighbors/%", "/open-jobs/%FF"])(
    "shows the not-found page for %s",
    async (path) => {
      expect(await rewrittenTo(path)).toBe("http://localhost/not-found");
    },
  );

  it("leaves a well formed address alone", async () => {
    expect(await rewrittenTo("/problems/%E0%A4%A4")).toBeNull();
  });
});
