import { z } from "zod";

export const displayName = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^\P{Cc}*$/u, "Remove line breaks and control characters.");

const bio = z
  .string()
  .trim()
  .max(1000)
  .refine((value) => !value.includes("\0"), "Remove null characters.");

const httpsUrl = z
  .string()
  .max(200)
  .regex(/^https:\/\/[^\s\p{Cc}]+$/u, "Enter a link that starts with https://")
  .refine((value) => URL.canParse(value), "Enter a valid link.");

const websiteUrl = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value))
  .pipe(httpsUrl.nullable())
  .nullable();

export const profileInput = z.object({ displayName, bio, websiteUrl });

export const accountIdInput = z.uuid();
