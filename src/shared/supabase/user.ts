import { fail, succeed, type Result, type Unavailable } from "../index";
import type { Client } from "./client";

export type FindUserId = (
  client: Client,
) => Promise<Result<string | null, Unavailable>>;

export const findUserId: FindUserId = async (client) => {
  const { data, error } = await client.auth.getUser();
  if (!error) {
    return succeed(data.user.id);
  }
  const status = error.status ?? 0;
  const signedOut =
    error.name === "AuthSessionMissingError" ||
    (status >= 400 && status < 500 && status !== 429);
  return signedOut ? succeed(null) : fail({ code: "unavailable" });
};
