import { z } from "zod";
import { Constants, type Database } from "../../shared/database.types";
import type { Client } from "../../shared/supabase/client";
import type { Trade } from "../../shared/trades";

const chosenTrade = z.enum(Constants.public.Enums.trade);

export async function saveTradeWith(
  client: Client,
  input: unknown,
): Promise<boolean> {
  const parsed = chosenTrade.safeParse(input);
  if (!parsed.success) {
    return false;
  }
  const { error } = await client
    .from("account_trades")
    .insert({ trade: parsed.data });
  return !error;
}

export async function readTradeWith(
  client: Client,
  accountId: Database["public"]["Tables"]["account_trades"]["Row"]["account_id"],
): Promise<Trade | undefined> {
  const { data } = await client
    .from("account_trades")
    .select("trade")
    .eq("account_id", accountId)
    .maybeSingle();
  return data?.trade;
}
