import { describe, expect, it } from "vitest";
import { administrator, runSql, visitor } from "./stack";

describe("the limit for each address", () => {
  it("is for the server only and counts an IPv6 network as one", async () => {
    const network = `2001:db8:${crypto.randomUUID().slice(0, 4)}`;
    const admit = async (host: number, client = administrator()) =>
      client.rpc("admit_auth_request", {
        visitor: `${network}::${String(host)}`,
        action: "email",
      });
    expect((await admit(1, visitor())).error?.code).toBe("42501");
    for (let host = 1; host <= 10; host += 1) {
      expect((await admit(host)).data).toBe(true);
    }
    expect((await admit(11)).data).toBe(false);
    runSql(
      `update public.auth_requests set requested_at = now() - interval '61 minutes' where source <<= '${network}::/64';`,
    );
    expect((await admit(12)).data).toBe(true);
  });
});
