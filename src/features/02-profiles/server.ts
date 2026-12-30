import "server-only";
import { cache } from "react";
import { withDeadline } from "../../shared/deadline";
import type { Result } from "../../shared";
import {
  createSessionClient,
  requestClient,
  requestUserId,
} from "../../shared/supabase/server";
import {
  getOwnProfileWith,
  getProfileWith,
  updateOwnProfileWith,
  type GetProfileError,
  type Profile,
  type UpdateProfileError,
} from "./profiles";

export const getOwnProfile = cache(
  async (): Promise<Result<Profile, GetProfileError>> =>
    withDeadline(getOwnProfileWith(await requestClient(), requestUserId)),
);

export const getProfile = cache(
  async (accountId: unknown): Promise<Result<Profile, GetProfileError>> =>
    withDeadline(
      getProfileWith(await requestClient(), accountId, requestUserId),
    ),
);

export async function updateOwnProfile(
  input: unknown,
): Promise<Result<Profile, UpdateProfileError>> {
  return withDeadline(
    updateOwnProfileWith(await createSessionClient(), input),
  );
}
