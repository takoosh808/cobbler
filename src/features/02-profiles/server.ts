import "server-only";
import type { Result } from "../../shared";
import { createSessionClient } from "../../shared/supabase/server";
import {
  getOwnProfileWith,
  getProfileWith,
  updateOwnProfileWith,
  type GetProfileError,
  type Profile,
  type UpdateProfileError,
} from "./profiles";

export async function getOwnProfile(): Promise<
  Result<Profile, GetProfileError>
> {
  return getOwnProfileWith(await createSessionClient());
}

export async function getProfile(
  accountId: unknown,
): Promise<Result<Profile, GetProfileError>> {
  return getProfileWith(await createSessionClient(), accountId);
}

export async function updateOwnProfile(
  input: unknown,
): Promise<Result<Profile, UpdateProfileError>> {
  return updateOwnProfileWith(await createSessionClient(), input);
}
