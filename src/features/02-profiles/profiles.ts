import { z } from "zod";
import {
  fail,
  succeed,
  type Id,
  type InvalidInput,
  type Result,
  type Unavailable,
} from "../../shared";
import { Constants } from "../../shared/database.types";
import type { Client } from "../../shared/supabase/client";
import { findUserId, type FindUserId } from "../../shared/supabase/user";
import type { Role } from "../01-accounts/auth";
import { accountIdInput, profileInput } from "./schemas";

export interface Profile {
  readonly accountId: Id<"account">;
  readonly role: Role;
  readonly displayName: string;
  readonly bio: string;
  readonly websiteUrl: string | null;
}

export type ProfileField = keyof z.infer<typeof profileInput>;

export interface Unauthenticated {
  readonly code: "unauthenticated";
}

export interface NotFound {
  readonly code: "not-found";
}

export type GetProfileError = Unauthenticated | NotFound | Unavailable;

export type UpdateProfileError =
  | InvalidInput<ProfileField>
  | Unauthenticated
  | NotFound
  | Unavailable;

const columns = "id, role, display_name, bio, website_url";

const profileRow = z
  .object({
    id: z.uuid(),
    role: z.enum(Constants.public.Enums.account_role),
    display_name: z.string(),
    bio: z.string(),
    website_url: z.string().nullable(),
  })
  .transform((row): Profile => ({
    accountId: { kind: "account", value: row.id },
    role: row.role,
    displayName: row.display_name,
    bio: row.bio,
    websiteUrl: row.website_url,
  }));

function toProfile(response: {
  readonly data: unknown;
  readonly error: unknown;
}): Result<Profile, NotFound | Unavailable> {
  const parsed = profileRow.nullable().safeParse(response.data);
  if (response.error || !parsed.success) {
    return fail({ code: "unavailable" });
  }
  return parsed.data ? succeed(parsed.data) : fail({ code: "not-found" });
}

async function signedInId(
  client: Client,
  findUser: FindUserId,
): Promise<Result<string, Unauthenticated | Unavailable>> {
  const user = await findUser(client);
  if (!user.ok) {
    return user;
  }
  return user.value === null
    ? fail({ code: "unauthenticated" })
    : succeed(user.value);
}

async function readProfile(client: Client, id: string) {
  return toProfile(
    await client.from("profiles").select(columns).eq("id", id).maybeSingle(),
  );
}

export async function getOwnProfileWith(
  client: Client,
  findUser: FindUserId = findUserId,
): Promise<Result<Profile, GetProfileError>> {
  const id = await signedInId(client, findUser);
  return id.ok ? readProfile(client, id.value) : id;
}

export async function getProfileWith(
  client: Client,
  accountId: unknown,
  findUser: FindUserId = findUserId,
): Promise<Result<Profile, GetProfileError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const parsed = accountIdInput.safeParse(accountId);
  return parsed.success
    ? readProfile(client, parsed.data)
    : fail({ code: "not-found" });
}

export async function updateOwnProfileWith(
  client: Client,
  input: unknown,
): Promise<Result<Profile, UpdateProfileError>> {
  const parsed = profileInput.safeParse(input);
  if (!parsed.success) {
    return fail({
      code: "invalid-input",
      fields: z.flattenError(parsed.error).fieldErrors,
    });
  }
  const id = await signedInId(client, findUserId);
  if (!id.ok) {
    return id;
  }
  const { displayName, bio, websiteUrl } = parsed.data;
  return toProfile(
    await client
      .from("profiles")
      .update({ display_name: displayName, bio, website_url: websiteUrl })
      .eq("id", id.value)
      .select(columns)
      .maybeSingle(),
  );
}
