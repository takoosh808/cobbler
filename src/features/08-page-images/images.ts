import sharp from "sharp";
import { z } from "zod";
import {
  fail,
  succeed,
  type NotFound,
  type Result,
  type Unauthenticated,
  type Unavailable,
} from "../../shared";
import { Constants } from "../../shared/database.types";
import type { Client } from "../../shared/supabase/client";
import { signedInId } from "../../shared/supabase/signed-in";
import { cleanImage, type ImageType } from "./bytes";
import {
  imageIdInput,
  imageKindInput,
  imageKinds,
  imageLimits,
  photoDescriptionInput,
  type ImageKind,
} from "./schemas";

const bucket = "page-images";
const tooMany = "PT429";

export interface PageImage {
  readonly id: string;
  readonly kind: ImageKind;
  readonly width: number;
  readonly height: number;
  readonly description: string | null;
}

export interface ImageFile {
  readonly contentType: ImageType;
  readonly bytes: Blob;
}

export type AddImageError =
  | { readonly code: "wrong-type" }
  | { readonly code: "too-large" }
  | { readonly code: "full" }
  | { readonly code: "no-page" }
  | { readonly code: "no-description" }
  | { readonly code: "rate-limited" }
  | Unauthenticated
  | Unavailable;

export type RemoveImageError = NotFound | Unauthenticated | Unavailable;

const imageRow = z.object({
  id: z.uuid(),
  kind: z.enum(imageKinds),
  width: z.number(),
  height: z.number(),
  description: z.string().nullable(),
});

const pageRow = z
  .object({
    id: z.uuid(),
    kind: z.enum(Constants.public.Enums.account_role),
  })
  .nullable();

const newRow = z.object({ id: z.uuid(), path: z.string() });

const fileRow = z.object({
  path: z.string(),
  content_type: z.enum(["image/jpeg", "image/png"]),
});

export async function listImagesWith(
  client: Client,
  pageId: string,
): Promise<Result<readonly PageImage[], Unavailable>> {
  const { data, error } = await client.rpc("list_page_images", {
    page: pageId,
  });
  const rows = z.array(imageRow).safeParse(data);
  return error || !rows.success
    ? fail({ code: "unavailable" })
    : succeed(rows.data);
}

async function insertInFreeSlot(
  service: Client,
  row: {
    readonly page_id: string;
    readonly kind: ImageKind;
    readonly content_type: ImageType;
    readonly width: number;
    readonly height: number;
    readonly description: string | undefined;
  },
): Promise<Result<z.infer<typeof newRow>, AddImageError>> {
  const { data, error } = await service.rpc("reserve_page_image", {
    target_page: row.page_id,
    image_type: row.kind,
    mime: row.content_type,
    pixels_wide: row.width,
    pixels_high: row.height,
    ...(row.description !== undefined && { caption: row.description }),
  });
  if (error?.code === tooMany) {
    return fail({ code: "rate-limited" });
  }
  const rows = z.array(newRow).max(1).safeParse(data);
  if (error || !rows.success) {
    return fail({ code: "unavailable" });
  }
  const [made] = rows.data;
  return made ? succeed(made) : fail({ code: "full" });
}

export async function addImageWith(
  session: Client,
  service: Client,
  kind: unknown,
  upload: Uint8Array,
  description?: unknown,
): Promise<Result<null, AddImageError>> {
  const own = await signedInId(session);
  if (!own.ok) {
    return own;
  }
  const wanted = imageKindInput.safeParse(kind);
  if (!wanted.success) {
    return fail({ code: "wrong-type" });
  }
  if (upload.length > imageLimits.bytes) {
    return fail({ code: "too-large" });
  }
  const image = cleanImage(upload);
  if (!image) {
    return fail({ code: "wrong-type" });
  }
  const { width, height, contentType } = image;
  if (
    Math.min(width, height) < 1 ||
    Math.max(width, height) > imageLimits.storedSide
  ) {
    return fail({ code: "too-large" });
  }
  try {
    await sharp(image.bytes, {
      failOn: "warning",
      limitInputPixels: imageLimits.storedSide ** 2,
    }).raw().toBuffer();
  } catch {
    return fail({ code: "wrong-type" });
  }
  const page = await session
    .from("public_pages")
    .select("id, kind")
    .eq("account_id", own.value)
    .maybeSingle();
  const found = pageRow.safeParse(page.data);
  if (page.error || !found.success) {
    return fail({ code: "unavailable" });
  }
  if (!found.data) {
    return fail({ code: "no-page" });
  }
  const described =
    found.data.kind === "developer" && wanted.data === "photo";
  const caption = photoDescriptionInput.safeParse(description);
  if (described && !caption.success) {
    return fail({ code: "no-description" });
  }
  const made = await insertInFreeSlot(service, {
    page_id: found.data.id,
    kind: wanted.data,
    content_type: contentType,
    width,
    height,
    description: described ? caption.data : undefined,
  });
  if (!made.ok) {
    return made;
  }
  const { error } = await service.storage
    .from(bucket)
    .upload(made.value.path, image.bytes, { contentType });
  if (error) {
    const release = () => service.from("page_images").delete().eq("id", made.value.id);
    if ((await release()).error) {
      await release();
    }
    return fail({ code: "unavailable" });
  }
  return succeed(null);
}

export type DescribeImageError =
  | { readonly code: "no-description" }
  | RemoveImageError;

export async function describeImageWith(
  session: Client,
  imageId: unknown,
  description: unknown,
): Promise<Result<null, DescribeImageError>> {
  const own = await signedInId(session);
  if (!own.ok) {
    return own;
  }
  const id = imageIdInput.safeParse(imageId);
  if (!id.success) {
    return fail({ code: "not-found" });
  }
  const caption = photoDescriptionInput.safeParse(description);
  if (!caption.success) {
    return fail({ code: "no-description" });
  }
  const { data, error } = await session
    .from("page_images")
    .update({ description: caption.data })
    .eq("id", id.data)
    .select("id");
  if (error) {
    return fail({ code: "unavailable" });
  }
  return data.length === 1 ? succeed(null) : fail({ code: "not-found" });
}

export async function removeImageWith(
  session: Client,
  imageId: unknown,
): Promise<Result<null, RemoveImageError>> {
  const own = await signedInId(session);
  if (!own.ok) {
    return own;
  }
  const id = imageIdInput.safeParse(imageId);
  if (!id.success) {
    return fail({ code: "not-found" });
  }
  const { data, error } = await session
    .from("page_images")
    .delete()
    .eq("id", id.data)
    .select("id");
  if (error) {
    return fail({ code: "unavailable" });
  }
  return data.length === 1 ? succeed(null) : fail({ code: "not-found" });
}

export async function readImageWith(
  session: Client,
  service: Client,
  imageId: unknown,
  ifNoneMatch: string | null = null,
): Promise<Result<ImageFile | null, NotFound | Unavailable>> {
  const id = imageIdInput.safeParse(imageId);
  if (!id.success) {
    return fail({ code: "not-found" });
  }
  const { data, error } = await session.rpc("read_page_image", {
    image: id.data,
  });
  const rows = z.array(fileRow).safeParse(data);
  if (error || !rows.success) {
    return fail({ code: "unavailable" });
  }
  const [row] = rows.data;
  if (!row) {
    return fail({ code: "not-found" });
  }
  const tag = `"${id.data}"`;
  if (
    ifNoneMatch?.trim() === "*" ||
    ifNoneMatch?.split(",").some((item) => item.trim().replace(/^W\//, "") === tag)
  ) {
    return succeed(null);
  }
  const file = await service.storage.from(bucket).download(row.path);
  return file.error
    ? fail({ code: "unavailable" })
    : succeed({ contentType: row.content_type, bytes: file.data });
}
