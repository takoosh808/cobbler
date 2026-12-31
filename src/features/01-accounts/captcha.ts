import { z } from "zod";

export const captchaField = "cf-turnstile-response";

export const captchaInput = z.object({
  captchaToken: z.string().min(1).max(2048),
});

const siteKey = z.string().trim().min(1);

export function readCaptchaSiteKey(
  source: Readonly<Record<string, string | undefined>> = process.env,
): string | null {
  return siteKey.safeParse(source["TURNSTILE_SITE_KEY"]).data ?? null;
}
