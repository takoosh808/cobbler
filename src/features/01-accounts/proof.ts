import { z } from "zod";
import type { Client } from "../../shared/supabase/client";
import { findUserId } from "../../shared/supabase/user";

export const emailProofWindowSeconds = 15 * 60;

const emailProof = z.object({
  method: z.enum(["otp", "recovery"]),
  timestamp: z.number(),
});

export function isRecentEmailProof(
  methods: readonly unknown[],
  nowSeconds: number,
): boolean {
  const earliest = nowSeconds - emailProofWindowSeconds;
  return methods.some((entry) => {
    const proof = emailProof.safeParse(entry);
    return proof.success && proof.data.timestamp >= earliest;
  });
}

export async function hasRecentEmailProof(client: Client): Promise<boolean> {
  const { data } = await client.auth.getClaims();
  return isRecentEmailProof(data?.claims.amr ?? [], Date.now() / 1000);
}

export async function missingProof(
  client: Client,
): Promise<"session-ended" | "no-proof" | null> {
  if (await hasRecentEmailProof(client)) {
    return null;
  }
  const user = await findUserId(client);
  return user.ok && user.value === null ? "session-ended" : "no-proof";
}
