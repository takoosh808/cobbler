import { z } from "zod";

const environment = z
  .object({
    SUPABASE_URL: z.url({ protocol: /^https?$/ }),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    SUPABASE_SECRET_KEY: z
      .union([z.literal(""), z.string().startsWith("sb_secret_")])
      .optional(),
    VERCEL_ENV: z.string().optional(),
  })
  .refine(
    (value) =>
      value.VERCEL_ENV !== "production" || Boolean(value.SUPABASE_SECRET_KEY),
  );

export interface SupabaseConfig {
  readonly url: string;
  readonly publishableKey: string;
  readonly secretKey: string | null;
}

type Environment = Readonly<Record<string, string | undefined>>;

export const configProblem =
  "Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. Production also requires SUPABASE_SECRET_KEY (sb_secret_...) so rate limits apply per visitor.";

export function readSupabaseConfig(
  source: Environment = process.env,
): SupabaseConfig | null {
  const parsed = environment.safeParse(source);
  return parsed.success
    ? {
        url: parsed.data.SUPABASE_URL,
        publishableKey: parsed.data.SUPABASE_PUBLISHABLE_KEY,
        secretKey: parsed.data.SUPABASE_SECRET_KEY || null,
      }
    : null;
}

const address = z.union([z.ipv4(), z.ipv6()]);

export function trustedClientIp(
  headers: { readonly get: (name: string) => string | null },
  source: Environment = process.env,
): string | null {
  if (source["VERCEL"] !== "1") {
    return null;
  }
  const first = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const parsed = address.safeParse(first);
  return parsed.success ? parsed.data : null;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const;
