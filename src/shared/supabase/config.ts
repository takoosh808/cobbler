import { z } from "zod";

const environment = z.object({
  SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

export interface SupabaseConfig {
  readonly url: string;
  readonly publishableKey: string;
}

export function readSupabaseConfig(
  source: Readonly<Record<string, string | undefined>> = process.env,
): SupabaseConfig | null {
  const parsed = environment.safeParse(source);
  return parsed.success
    ? {
        url: parsed.data.SUPABASE_URL,
        publishableKey: parsed.data.SUPABASE_PUBLISHABLE_KEY,
      }
    : null;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const;
