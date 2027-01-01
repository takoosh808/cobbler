import { imageLimits, type ImageKind } from "./schemas";

const attempts = [
  { scale: 1, quality: 0.85 },
  { scale: 1, quality: 0.7 },
  { scale: 0.75, quality: 0.7 },
  { scale: 0.5, quality: 0.7 },
] as const;

function draw(
  source: ImageBitmap,
  side: number,
  type: "image/jpeg" | "image/png",
  quality: number,
): Promise<Blob | null> {
  const ratio = Math.min(1, side / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * ratio));
  canvas.height = Math.max(1, Math.round(source.height * ratio));
  const context = canvas.getContext("2d");
  if (!context) {
    return Promise.resolve(null);
  }
  if (type === "image/jpeg") {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });
}

export async function resizeImage(
  file: File,
  kind: ImageKind,
): Promise<Blob | null> {
  const source = await createImageBitmap(file).catch(() => null);
  if (!source) {
    return null;
  }
  const type = kind === "logo" ? "image/png" : "image/jpeg";
  for (const { scale, quality } of attempts) {
    const blob = await draw(
      source,
      imageLimits.resizeSide[kind] * scale,
      type,
      quality,
    );
    if (blob && blob.size <= imageLimits.bytes) {
      return blob;
    }
  }
  return null;
}
