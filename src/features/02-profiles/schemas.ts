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

function linkProblem(link: string): string | null {
  if (link === "") {
    return badLink;
  }
  const labels = new URL(link).hostname.split(".");
  if (labels.some((label) => label.startsWith("xn--"))) {
    return "International domain names are not supported. Use a web address written in English letters.";
  }
  if (link.length > 200) {
    return "That link is longer than 200 characters once special characters are encoded.";
  }
  return webAddress.test(link) ? null : badLink;
}

const websiteUrl = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : normalizeLink(value)))
  .superRefine((link, context) => {
    const problem = link === null ? null : linkProblem(link);
    if (problem) {
      context.addIssue({ code: "custom", message: problem });
    }
  })
  .nullable();

export const profileInput = z.object({ displayName, bio, websiteUrl });

export const accountIdInput = z.uuid();
