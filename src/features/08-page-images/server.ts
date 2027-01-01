import "server-only";
import { fail, type Result, type Unavailable } from "../../shared";
import { withDeadline } from "../../shared/deadline";
import {
  createServiceClient,
  createSessionClient,
  requestClient,
} from "../../shared/supabase/server";
import {
  addImageWith,
  describeImageWith,
  listImagesWith,
  readImageWith,
  removeImageWith,
  type PageImage,
} from "./images";

export function imagesConfigured(): boolean {
  return createServiceClient() !== null;
}

export async function listImages(
  pageId: string,
): Promise<Result<readonly PageImage[], Unavailable>> {
  return withDeadline(listImagesWith(await requestClient(), pageId));
}

export async function addImage(
  kind: unknown,
  upload: Uint8Array,
  description: unknown,
) {
  const service = createServiceClient();
  return service
    ? withDeadline(
        addImageWith(
          await createSessionClient(),
          service,
          kind,
          upload,
          description,
        ),
      )
    : fail({ code: "unavailable" as const });
}

export async function describeImage(imageId: unknown, description: unknown) {
  return withDeadline(
    describeImageWith(await createSessionClient(), imageId, description),
  );
}

export async function removeImage(imageId: unknown) {
  return withDeadline(
    removeImageWith(await createSessionClient(), imageId),
  );
}

export async function readImage(imageId: string, ifNoneMatch: string | null = null) {
  const service = createServiceClient();
  return service
    ? withDeadline(
        readImageWith(await requestClient(), service, imageId, ifNoneMatch),
      )
    : fail({ code: "not-found" as const });
}
