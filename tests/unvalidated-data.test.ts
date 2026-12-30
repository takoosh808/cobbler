import { describe, expectTypeOf, it } from "vitest";

const request = new Request("https://example.com", {
  method: "POST",
  body: "{}",
});

describe("outside data", () => {
  it("is unknown until validated", async () => {
    const fromResponse = await new Response("{}").json();
    const fromRequest = await request.json();
    const fromText = JSON.parse("{}");

    expectTypeOf(fromResponse).toEqualTypeOf<unknown>();
    expectTypeOf(fromRequest).toEqualTypeOf<unknown>();
    expectTypeOf(fromText).toEqualTypeOf<unknown>();
  });
});
