import { z } from "zod";
import {
  fail,
  succeed,
  type Id,
  type Page,
  type Result,
  type Unavailable,
} from "../../shared";
import { Constants } from "../../shared/database.types";
import { pageSize } from "../../shared/page";
import type { Client } from "../../shared/supabase/client";
import type { Trade } from "../../shared/trades";
import { directoryInput } from "./schemas";

export interface CardImage {
  readonly id: string;
  readonly kind: (typeof Constants.public.Enums.image_kind)[number];
  readonly width: number;
  readonly height: number;
  readonly description: string | null;
}

export interface Profile {
  readonly id: Id<"public-page">;
  readonly name: string;
  readonly trade: Trade;
  readonly summary: string;
  readonly professor: boolean;
  readonly image: CardImage | null;
}

export type ListDirectoryError =
  | { readonly code: "invalid-input" }
  | Unavailable;

const shared = {
  id: z.uuid(),
  display_name: z.string(),
  trade: z.enum(Constants.public.Enums.trade),
  summary: z.string(),
  professor: z.boolean(),
};

const row = z.union([
  z.object({
    ...shared,
    image_id: z.uuid(),
    image_kind: z.enum(Constants.public.Enums.image_kind),
    image_width: z.int(),
    image_height: z.int(),
    image_description: z.string().nullable(),
  }),
  z.object({ ...shared, image_id: z.null() }),
]);

function toProfile(found: z.infer<typeof row>): Profile {
  return {
    id: { kind: "public-page", value: found.id },
    name: found.display_name,
    trade: found.trade,
    summary: found.summary,
    professor: found.professor,
    image:
      found.image_id === null
        ? null
        : {
            id: found.image_id,
            kind: found.image_kind,
            width: found.image_width,
            height: found.image_height,
            description: found.image_description,
          },
  };
}

export async function listDirectoryWith(
  client: Client,
  trades: readonly Trade[],
  input: unknown,
): Promise<Result<Page<Profile>, ListDirectoryError>> {
  const parsed = directoryInput(trades).safeParse(input);
  if (!parsed.success) {
    return fail({ code: "invalid-input" });
  }
  const { trade, after } = parsed.data;
  const { data, error } = await client.rpc("list_directory", {
    ...(trade && { trade_filter: trade }),
    ...(after && { after_page: after }),
  });
  const rows = z.array(row).safeParse(data);
  if (error || !rows.success) {
    return fail({ code: "unavailable" });
  }
  const shown = rows.data.slice(0, pageSize);
  return succeed({
    items: shown.map(toProfile),
    next: rows.data.length > pageSize ? (shown.at(-1)?.id ?? null) : null,
  });
}
