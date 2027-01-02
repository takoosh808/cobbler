import "server-only";
import { Card } from "../../shared/ui";
import { ImageManager } from "./image-manager";
import { imagesConfigured, listImages } from "./server";

export async function EditImages({
  pageId,
  describePhotos,
}: {
  readonly pageId: string | null;
  readonly describePhotos: boolean;
}) {
  const images =
    pageId !== null && imagesConfigured() ? await listImages(pageId) : null;
  return (
    <Card title="Logo and photos">
      {pageId === null ? (
        <p>Save your page before you add images.</p>
      ) : images?.ok ? (
        <ImageManager
          images={images.value}
          describePhotos={describePhotos}
        />
      ) : (
        <p>Images are not available now.</p>
      )}
    </Card>
  );
}
