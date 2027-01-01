import { z } from "zod";
import {
  fail,
  succeed,
  type Id,
  type NotFound,
  type Page,
  type Result,
  type Unavailable,
} from "../../shared";
import { Constants } from "../../shared/database.types";
import type { Client } from "../../shared/supabase/client";
import { pageSize } from "../../shared/page";
import {
  ticketRow,
  toTicket,
  type Ticket,
  type TicketHeading,
} from "../03-problems/problems";
import {
  ticketPriorities,
  ticketTypes,
} from "../03-problems/schemas";
import {
  jobCursorInput,
  publicIdInput,
  tradeInput,
  type Trade,
} from "./schemas";

interface PageBase {
  readonly id: Id<"public-page">;
  readonly trade: Trade;
}

export type PageContent = PageBase &
  (
    | {
        readonly kind: "business";
        readonly story: string;
        readonly goods: string;
        readonly address: string;
        readonly openingHours: string;
      }
    | {
        readonly kind: "developer";
        readonly about: string;
        readonly startPriceUsd: number;
      }
  );

export type PublicPage = PageContent & { readonly displayName: string };

export interface PublicJobSummary {
  readonly id: Id<"problem">;
  readonly ticketNumber: number;
  readonly heading: TicketHeading | null;
  readonly title: string;
  readonly summary: string;
  readonly rewardUsd: number | null;
  readonly category: (typeof Constants.public.Enums.problem_category)[number];
}

export interface PublicJob {
  readonly id: Id<"problem">;
  readonly pageId: Id<"public-page">;
  readonly displayName: string;
  readonly ticketNumber: number;
  readonly ticket: Ticket | null;
  readonly title: string;
  readonly description: string;
  readonly doneWhen: string;
  readonly rewardUsd: number | null;
  readonly category: PublicJobSummary["category"];
}

export type ReadPublicError = NotFound | Unavailable;

const shared = { id: z.uuid(), trade: tradeInput };

export const pageContentRow = z.discriminatedUnion("kind", [
  z.object({
    ...shared,
    kind: z.literal("business"),
    story: z.string(),
    goods: z.string(),
    address: z.string(),
    opening_hours: z.string(),
  }),
  z.object({
    ...shared,
    kind: z.literal("developer"),
    about: z.string(),
    start_price_usd: z.number(),
  }),
]);

export function toPageContent(
  row: z.infer<typeof pageContentRow>,
): PageContent {
  const base = {
    id: { kind: "public-page", value: row.id },
    trade: row.trade,
  } as const;
  return row.kind === "business"
    ? {
        ...base,
        kind: row.kind,
        story: row.story,
        goods: row.goods,
        address: row.address,
        openingHours: row.opening_hours,
      }
    : {
        ...base,
        kind: row.kind,
        about: row.about,
        startPriceUsd: row.start_price_usd,
      };
}

const category = z.enum(Constants.public.Enums.problem_category);

const nameRow = z.looseObject({ display_name: z.string() });

const summaryRow = z.object({
  id: z.uuid(),
  ticket_number: z.int(),
  type: z.enum(ticketTypes).nullable(),
  priority: z.enum(ticketPriorities).nullable(),
  title: z.string(),
  summary: z.string(),
  reward_usd: z.number().nullable(),
  category,
});

const jobRow = z
  .object({
  id: z.uuid(),
  page_id: z.uuid(),
  display_name: z.string(),
  title: z.string(),
  description: z.string(),
  done_when: z.string(),
  reward_usd: z.number().nullable(),
    category,
    ticket_number: z.int(),
  })
  .and(ticketRow);

export async function readPublicPageWith(
  client: Client,
  pageId: unknown,
): Promise<Result<PublicPage, ReadPublicError>> {
  const id = publicIdInput.safeParse(pageId);
  if (!id.success) {
    return fail({ code: "not-found" });
  }
  const { data, error } = await client.rpc("read_public_page", {
    page: id.data,
  });
  const rows = z.array(z.unknown()).safeParse(data);
  if (error || !rows.success) {
    return fail({ code: "unavailable" });
  }
  const [first] = rows.data;
  if (first === undefined) {
    return fail({ code: "not-found" });
  }
  const name = nameRow.safeParse(first);
  const content = pageContentRow.safeParse(first);
  return name.success && content.success
    ? succeed({
        ...toPageContent(content.data),
        displayName: name.data.display_name,
      })
    : fail({ code: "unavailable" });
}

export async function listPublicJobsWith(
  client: Client,
  pageId: unknown,
  after: unknown,
): Promise<Result<Page<PublicJobSummary>, ReadPublicError>> {
  const id = publicIdInput.safeParse(pageId);
  const cursor = jobCursorInput.safeParse(after);
  if (!id.success || !cursor.success) {
    return fail({ code: "not-found" });
  }
  const { data, error } = await client.rpc("list_public_jobs", {
    page: id.data,
    ...(cursor.data && { after_job: cursor.data }),
  });
  const rows = z.array(summaryRow).safeParse(data);
  if (error || !rows.success) {
    return fail({ code: "unavailable" });
  }
  const shown = rows.data.slice(0, pageSize);
  return succeed({
    items: shown.map((row) => ({
      id: { kind: "problem", value: row.id },
      ticketNumber: row.ticket_number,
      heading:
        row.type === null || row.priority === null
          ? null
          : { type: row.type, priority: row.priority },
      title: row.title,
      summary: row.summary,
      rewardUsd: row.reward_usd,
      category: row.category,
    })),
    next: rows.data.length > pageSize ? (shown.at(-1)?.id ?? null) : null,
  });
}

export async function readPublicJobWith(
  client: Client,
  jobId: unknown,
): Promise<Result<PublicJob, ReadPublicError>> {
  const id = publicIdInput.safeParse(jobId);
  if (!id.success) {
    return fail({ code: "not-found" });
  }
  const { data, error } = await client.rpc("read_public_job", {
    job: id.data,
  });
  const rows = z.array(jobRow).safeParse(data);
  if (error || !rows.success) {
    return fail({ code: "unavailable" });
  }
  const [row] = rows.data;
  return row
    ? succeed({
        id: { kind: "problem", value: row.id },
        pageId: { kind: "public-page", value: row.page_id },
        displayName: row.display_name,
        ticketNumber: row.ticket_number,
        ticket: toTicket(row),
        title: row.title,
        description: row.description,
        doneWhen: row.done_when,
        rewardUsd: row.reward_usd,
        category: row.category,
      })
    : fail({ code: "not-found" });
}
