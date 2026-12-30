import { z } from "zod";
import { Constants } from "../../shared/database.types";
import { displayName } from "../02-profiles/schemas";

export const roles = Constants.public.Enums.account_role;

const email = z.string().trim().pipe(z.email().max(254));

const password = z.string().min(8).max(72);

const confirmedAdult = z.union([z.literal(true), z.literal("on")], {
  error: "You must confirm that you are 18 or older.",
});

export const signUpInput = z.object({ email, confirmedAdult });

export const completeAccountInput = z.object({
  password,
  role: z.enum(roles),
  displayName,
  confirmedAdult,
});

export const emailInput = z.object({ email });

export const emailLinkInput = z.object({
  token_hash: z.string().min(1).max(256),
  type: z.enum(["email", "recovery"]),
});

export const newPasswordInput = z.object({ password });

export const signInInput = z.object({
  email,
  password: z.string().min(1).max(72),
});
