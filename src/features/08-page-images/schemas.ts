import { z } from "zod";
import { Constants, type Database } from "../../shared/database.types";
import { singleLine } from "../03-problems/schemas";

export type ImageKind = Database["public"]["Enums"]["image_kind"];

export const imageKinds = Constants.public.Enums.image_kind;

export const imageKindInput = z.enum(imageKinds);

export const imageIdInput = z.uuid();

export const imageLimits = {
  bytes: 900_000,
  storedSide: 2000,
  count: { logo: 1, photo: 6 },
  description: 150,
  resizeSide: { logo: 512, photo: 1600 },
} as const;

export const photoDescriptionInput = singleLine(imageLimits.description);
