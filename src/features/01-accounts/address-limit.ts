import {
  fail,
  type RateLimited,
  type Result,
  type Unavailable,
} from "../../shared";
import type { Client } from "../../shared/supabase/client";

export interface AddressLimiter {
  readonly client: Client;
  readonly address: string;
}

export async function withinAddressLimit<Value, Failure>(
  limiter: AddressLimiter | null,
  action: "sign-in" | "email",
  request: () => Promise<Result<Value, Failure>>,
): Promise<Result<Value, Failure | RateLimited | Unavailable>> {
  if (!limiter) {
    return request();
  }
  const { data, error } = await limiter.client.rpc("admit_auth_request", {
    visitor: limiter.address,
    action,
  });
  if (error) {
    return fail({ code: "unavailable" });
  }
  return data ? request() : fail({ code: "rate-limited" });
}
