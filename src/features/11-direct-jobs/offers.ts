import { z } from "zod";
import {
  fail,
  succeed,
  type Forbidden,
  type Id,
  type NotFound,
  type Result,
  type Unauthenticated,
  type Unavailable,
} from "../../shared";
import type { Client } from "../../shared/supabase/client";
import { signedInId } from "../../shared/supabase/signed-in";
import { problemIdInput } from "../03-problems/schemas";

export type AnswerError =
  | Unauthenticated
  | Forbidden
  | NotFound
  | { readonly code: "closed" }
  | Unavailable;

const refusals = {
  "42501": "forbidden",
  PT404: "not-found",
  PT409: "closed",
} as const;

const refusal = z.enum(["42501", "PT404", "PT409"]);

const acceptedJob = z.object({ id: z.uuid() });

async function offerOf(
  client: Client,
  problemId: unknown,
): Promise<Result<string, Unauthenticated | NotFound | Unavailable>> {
  const own = await signedInId(client);
  if (!own.ok) {
    return own;
  }
  const id = problemIdInput.safeParse(problemId);
  return id.success ? succeed(id.data) : fail({ code: "not-found" });
}

function refused(error: { readonly code: string } | null) {
  const known = refusal.safeParse(error?.code);
  return known.success ? fail({ code: refusals[known.data] }) : null;
}

export async function acceptOfferWith(
  client: Client,
  problemId: unknown,
): Promise<Result<Id<"job">, AnswerError>> {
  const offer = await offerOf(client, problemId);
  if (!offer.ok) {
    return offer;
  }
  const response = await client
    .rpc("accept_direct_job", { target_problem: offer.value })
    .select("id")
    .single();
  const known = refused(response.error);
  if (known) {
    return known;
  }
  const job = acceptedJob.safeParse(response.data);
  return response.error || !job.success
    ? fail({ code: "unavailable" })
    : succeed({ kind: "job", value: job.data.id });
}

export async function refuseOfferWith(
  client: Client,
  problemId: unknown,
): Promise<Result<null, AnswerError>> {
  const offer = await offerOf(client, problemId);
  if (!offer.ok) {
    return offer;
  }
  const response = await client.rpc("refuse_direct_job", {
    target_problem: offer.value,
  });
  return (
    refused(response.error) ??
    (response.error ? fail({ code: "unavailable" }) : succeed(null))
  );
}
