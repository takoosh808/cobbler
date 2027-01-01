import { z } from "zod";
import {
  fail,
  succeed,
  type Forbidden,
  type Id,
  type InvalidInput,
  type Result,
  type Unauthenticated,
  type Unavailable,
} from "../../shared";
import { Constants, type Database } from "../../shared/database.types";
import type { Client } from "../../shared/supabase/client";
import { signedInId } from "../../shared/supabase/signed-in";
import { findUserId, type FindUserId } from "../../shared/supabase/user";
import { pageContentRow, toPageContent, type PageContent } from "./reading";
import {
  developerPageInput,
  publicIdInput,
  vendorPageInput,
} from "./schemas";

export type OwnPage = PageContent & { readonly isPublic: boolean };

export type PageField =
  | keyof z.infer<typeof vendorPageInput>
  | keyof z.infer<typeof developerPageInput>;

export type OwnPageError = Unauthenticated | Unavailable;

export type SavePageError =
  | InvalidInput<PageField>
  | Unauthenticated
  | Forbidden
  | Unavailable;

const columns =
  "id, kind, trade, story, goods, address, opening_hours, about, start_price_usd, is_public";

const ownFlag = z.looseObject({ is_public: z.boolean() });

export async function getOwnPageWith(
  client: Client,
  findUser: FindUserId = findUserId,
): Promise<Result<OwnPage | null, OwnPageError>> {
  const own = await signedInId(client, findUser);
  if (!own.ok) {
    return own;
  }
  const { data, error } = await client
    .from("public_pages")
    .select(columns)
    .eq("account_id", own.value)
    .maybeSingle();
  if (error) {
    return fail({ code: "unavailable" });
  }
  if (!data) {
    return succeed(null);
  }
  const flag = ownFlag.safeParse(data);
  const content = pageContentRow.safeParse(data);
  return flag.success && content.success
    ? succeed({
        ...toPageContent(content.data),
        isPublic: flag.data.is_public,
      })
    : fail({ code: "unavailable" });
}

const roleRow = z.object({
  role: z.enum(Constants.public.Enums.account_role),
});

function invalid(error: z.ZodError<Partial<Record<PageField, unknown>>>) {
  return fail({
    code: "invalid-input" as const,
    fields: z.flattenError(error).fieldErrors,
  });
}

type PageWrite = Database["public"]["Tables"]["public_pages"]["Insert"];

function parsePage(
  role: z.infer<typeof roleRow>["role"],
  input: unknown,
): Result<PageWrite, InvalidInput<PageField>> {
  if (role === "business") {
    const parsed = vendorPageInput.safeParse(input);
    if (!parsed.success) {
      return invalid(parsed.error);
    }
    const { openingHours, ...rest } = parsed.data;
    return succeed({ ...rest, opening_hours: openingHours });
  }
  const parsed = developerPageInput.safeParse(input);
  if (!parsed.success) {
    return invalid(parsed.error);
  }
  const { startPriceUsd, ...rest } = parsed.data;
  return succeed({ ...rest, start_price_usd: startPriceUsd });
}

export async function savePageWith(
  client: Client,
  input: unknown,
): Promise<Result<null, SavePageError>> {
  const own = await signedInId(client);
  if (!own.ok) {
    return own;
  }
  const profile = await client
    .from("profiles")
    .select("role")
    .eq("id", own.value)
    .maybeSingle();
  if (profile.error) {
    return fail({ code: "unavailable" });
  }
  const parsedRole = roleRow.safeParse(profile.data);
  if (!parsedRole.success) {
    return fail({ code: "forbidden" });
  }
  const page = parsePage(parsedRole.data.role, input);
  if (!page.ok) {
    return page;
  }
  const { error } = await client
    .from("public_pages")
    .upsert(page.value, { onConflict: "account_id" });
  return error ? fail({ code: "unavailable" }) : succeed(null);
}

export async function setPageVisibilityWith(
  client: Client,
  isPublic: boolean,
): Promise<Result<null, Unauthenticated | Unavailable>> {
  const own = await signedInId(client);
  if (!own.ok) {
    return own;
  }
  const { data, error } = await client
    .from("public_pages")
    .update({ is_public: isPublic })
    .eq("account_id", own.value)
    .select("id");
  return error || data.length !== 1
    ? fail({ code: "unavailable" })
    : succeed(null);
}

const ownerRow = z.object({ account_id: z.uuid() }).nullable();

export async function pageOwnerWith(
  client: Client,
  pageId: unknown,
): Promise<Id<"account"> | null> {
  const id = publicIdInput.safeParse(pageId);
  if (!id.success) {
    return null;
  }
  const { data } = await client
    .from("public_pages")
    .select("account_id")
    .eq("id", id.data)
    .maybeSingle();
  const row = ownerRow.safeParse(data);
  return row.success && row.data
    ? { kind: "account", value: row.data.account_id }
    : null;
}

const linkRow = z.object({ id: z.uuid() }).nullable();

export async function visiblePageOfWith(
  client: Client,
  accountId: string,
): Promise<Id<"public-page"> | null> {
  const { data } = await client
    .from("public_pages")
    .select("id")
    .eq("account_id", accountId)
    .eq("is_public", true)
    .maybeSingle();
  const row = linkRow.safeParse(data);
  return row.success && row.data
    ? { kind: "public-page", value: row.data.id }
    : null;
}
