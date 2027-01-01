import "server-only";
import { cache } from "react";
import { succeed, type Result, type Unavailable } from "../../shared";
import { withDeadline } from "../../shared/deadline";
import type { Client } from "../../shared/supabase/client";
import type { Trade } from "../../shared/trades";
import {
  createAddressLimiter,
  createSessionClient,
  requestClient,
} from "../../shared/supabase/server";
import { getOwnProfile } from "../02-profiles/server";
import {
  currentAccountWith,
  signOutWith,
  signUpWith,
  signInWith,
  requestPasswordResetWith,
  resendConfirmationWith,
  confirmEmailLinkWith,
  completePasswordResetWith,
  type CurrentAccount,
  type CompletePasswordResetError,
  type EmailLinkError,
  type EmailLinkOutcome,
  type EmailRequestError,
  type SignInError,
  type SignUpError,
} from "./auth";
import { withinAddressLimit } from "./address-limit";
import { completeAccountWith, type CompleteAccountError } from "./completion";
import { hasRecentEmailProof } from "./proof";
import { readTradeWith, saveTradeWith } from "./trade";

async function limitedByAddress<Failure>(
  action: "sign-in" | "email",
  request: (client: Client) => Promise<Result<null, Failure>>,
) {
  const [limiter, client] = await Promise.all([
    createAddressLimiter(),
    createSessionClient(),
  ]);
  return withDeadline(
    withinAddressLimit(limiter, action, () => request(client)),
  );
}

export async function signUp(
  input: unknown,
): Promise<Result<null, SignUpError>> {
  return limitedByAddress("email", (client) =>
    signUpWith(client, input),
  );
}

export async function signIn(
  input: unknown,
): Promise<Result<null, SignInError>> {
  return limitedByAddress("sign-in", (client) =>
    signInWith(client, input),
  );
}

export async function requestPasswordReset(
  input: unknown,
): Promise<Result<null, EmailRequestError>> {
  return limitedByAddress("email", (client) =>
    requestPasswordResetWith(client, input),
  );
}

export async function resendConfirmation(
  input: unknown,
): Promise<Result<null, EmailRequestError>> {
  return limitedByAddress("email", (client) =>
    resendConfirmationWith(client, input),
  );
}

export async function confirmEmailLink(
  input: unknown,
): Promise<Result<EmailLinkOutcome, EmailLinkError>> {
  return withDeadline(confirmEmailLinkWith(await createSessionClient(), input));
}

export async function completePasswordReset(
  input: unknown,
): Promise<Result<null, CompletePasswordResetError>> {
  return withDeadline(completePasswordResetWith(await createSessionClient(), input));
}

export async function signOut(): Promise<Result<null, Unavailable>> {
  return withDeadline(signOutWith(await createSessionClient()));
}

export async function completeAccount(
  input: unknown,
): Promise<Result<null, CompleteAccountError>> {
  return withDeadline(completeAccountWith(await createSessionClient(), input));
}

export async function saveTrade(trade: unknown): Promise<void> {
  const client = await createSessionClient();
  await saveTradeWith(client, trade);
}

export async function readTrade(
  accountId: string,
): Promise<Trade | undefined> {
  return readTradeWith(await createSessionClient(), accountId);
}

export const hasEmailProof = cache(async (): Promise<boolean> => {
  const proof = await withDeadline(
    hasRecentEmailProof(await requestClient()).then(succeed),
  );
  return proof.ok && proof.value;
});

export async function getCurrentAccount(): Promise<
  Result<CurrentAccount, Unavailable>
> {
  return currentAccountWith(await requestClient(), () => getOwnProfile());
}
