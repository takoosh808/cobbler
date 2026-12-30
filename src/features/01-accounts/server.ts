import "server-only";
import type { Result, Unavailable } from "../../shared";
import { createSessionClient } from "../../shared/supabase/server";
import {
  currentAccountWith,
  signInWith,
  signOutWith,
  signUpWith,
  type Account,
  type SignInError,
  type SignUpError,
  type SignUpOutcome,
} from "./auth";

export async function signUp(
  input: unknown,
): Promise<Result<SignUpOutcome, SignUpError>> {
  return signUpWith(await createSessionClient(), input);
}

export async function signIn(
  input: unknown,
): Promise<Result<null, SignInError>> {
  return signInWith(await createSessionClient(), input);
}

export async function signOut(): Promise<Result<null, Unavailable>> {
  return signOutWith(await createSessionClient());
}

export async function getCurrentAccount(): Promise<
  Result<Account | null, Unavailable>
> {
  return currentAccountWith(await createSessionClient());
}
