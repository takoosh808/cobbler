import "server-only";
import type { Id, Result } from "../../shared";
import { withDeadline } from "../../shared/deadline";
import { createSessionClient } from "../../shared/supabase/server";
import { acceptOfferWith, refuseOfferWith, type AnswerError } from "./offers";

export async function acceptOffer(
  problemId: string,
): Promise<Result<Id<"job">, AnswerError>> {
  return withDeadline(
    acceptOfferWith(await createSessionClient(), problemId),
  );
}

export async function refuseOffer(
  problemId: string,
): Promise<Result<null, AnswerError>> {
  return withDeadline(
    refuseOfferWith(await createSessionClient(), problemId),
  );
}
