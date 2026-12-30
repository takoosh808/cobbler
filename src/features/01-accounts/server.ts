import "server-only";
import type { Result, Unavailable } from "../../shared";
import { withDeadline } from "../../shared/deadline";
import {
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
  type Account,
  type CompletePasswordResetError,
  type EmailLinkError,
  type EmailLinkOutcome,
  type EmailRequestError,
  type SignInError,
  type SignUpError,
  type SignUpOutcome,
} from "./auth";

export async function signUp(
  input: unknown,
): Promise<Result<SignUpOutcome, SignUpError>> {
  return withDeadline(signUpWith(await createSessionClient(), input));
}

export async function signIn(
  input: unknown,
): Promise<Result<null, SignInError>> {
  return withDeadline(signInWith(await createSessionClient(), input));
}

export async function requestPasswordReset(
  input: unknown,
): Promise<Result<null, EmailRequestError>> {
  return withDeadline(requestPasswordResetWith(await createSessionClient(), input));
}

export async function resendConfirmation(
  input: unknown,
): Promise<Result<null, EmailRequestError>> {
  return withDeadline(resendConfirmationWith(await createSessionClient(), input));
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

export async function getCurrentAccount(): Promise<
  Result<Account | null, Unavailable>
> {
  return currentAccountWith(await requestClient(), () => getOwnProfile());
}
