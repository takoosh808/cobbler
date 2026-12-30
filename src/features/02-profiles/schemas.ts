import { z } from "zod";
import {
  hasInvisible,
  hasInvisibleBeyondLayout,
  hasVisibleBase,
  hiddenCharacterRule,
  withoutJoiners,
} from "./characters";

const invisible = "Remove invisible or control characters.";

export const displayName = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((value) => !hasInvisible(value), invisible)
  .refine(hasVisibleBase, "Include at least one visible character.");

const bio = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (value) => !hasInvisibleBeyondLayout(withoutJoiners(value)),
    hiddenCharacterRule,
  );

const webAddress = new RegExp(
  "^https://(?:(?!xn--)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?!xn--)[a-z][a-z0-9-]{0,61}[a-z0-9](?::(?:6553[0-5]|655[0-2][0-9]|65[0-4][0-9]{2}|6[0-4][0-9]{3}|[1-5][0-9]{4}|[0-9]{1,4}))?(?:[/?#][!-~]*)?$",
);

const badLink = "Enter a link to a website that starts with https://";

function normalizeLink(value: string): string {
  const plain =
    value.startsWith("https://") &&
    !/\s/u.test(value) &&
    !hasInvisible(value) &&
    URL.canParse(value);
  return plain ? new URL(value).href : "";
}

function linkProblem(link: string, max: number): string | null {
  if (link === "") {
    return badLink;
  }
  const labels = new URL(link).hostname.split(".");
  if (labels.some((label) => label.startsWith("xn--"))) {
    return "International domain names are not supported. Use a web address written in English letters.";
  }
  if (link.length > max) {
    return `That link is longer than ${String(max)} characters once special characters are encoded.`;
  }
  return webAddress.test(link) ? null : badLink;
}

function refuseBadLink(max: number) {
  return (link: string | null, context: z.RefinementCtx) => {
    const problem = link === null ? null : linkProblem(link, max);
    if (problem) {
      context.addIssue({ code: "custom", message: problem });
    }
  };
}

export const httpsLink = (max: number) =>
  z.string().trim().transform(normalizeLink).superRefine(refuseBadLink(max));

const websiteUrl = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : normalizeLink(value)))
  .superRefine(refuseBadLink(200))
  .nullable();

export const profileInput = z.object({ displayName, bio, websiteUrl });

export const accountIdInput = z.uuid();
