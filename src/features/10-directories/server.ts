import "server-only";
import type { Page, Result } from "../../shared";
import { withDeadline } from "../../shared/deadline";
import { requestClient } from "../../shared/supabase/server";
import type { Trade } from "../../shared/trades";
import {
  listDirectoryWith,
  type ListDirectoryError,
  type Profile,
} from "./directory";

export async function listDirectory(
  trades: readonly Trade[],
  input: unknown,
): Promise<Result<Page<Profile>, ListDirectoryError>> {
  return withDeadline(
    listDirectoryWith(await requestClient(), trades, input),
  );
}
