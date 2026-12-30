import { fail, succeed, type Result, type Unauthenticated, type Unavailable } from "../index";
import type { Client } from "./client";
import { findUserId, type FindUserId } from "./user";

export async function signedInId(
  client: Client,
  findUser: FindUserId = findUserId,
): Promise<Result<string, Unauthenticated | Unavailable>> {
  const user = await findUser(client);
  if (!user.ok) {
    return user;
  }
  return user.value === null
    ? fail({ code: "unauthenticated" })
    : succeed(user.value);
}
