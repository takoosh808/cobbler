import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "../../src/shared/database.types";

const environment = z
  .object({
    TEST_SUPABASE_URL: z.url(),
    TEST_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    TEST_SUPABASE_SECRET_KEY: z.string().min(1),
  })
  .parse(process.env);

const auth = { persistSession: false, autoRefreshToken: false };

export function visitor() {
  return createClient<Database>(
    environment.TEST_SUPABASE_URL,
    environment.TEST_SUPABASE_PUBLISHABLE_KEY,
    { auth },
  );
}

export function administrator() {
  return createClient<Database>(
    environment.TEST_SUPABASE_URL,
    environment.TEST_SUPABASE_SECRET_KEY,
    { auth },
  );
}

export const password = "correct horse battery";

export function freshEmail(): string {
  return `${crypto.randomUUID()}@example.test`;
}
