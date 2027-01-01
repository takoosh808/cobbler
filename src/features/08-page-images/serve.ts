import "server-only";
import sharp from "sharp";
import { readImage } from "./server";

type Context = { readonly params: Promise<{ readonly imageId: string }> };

const cardShortSide = 240;
const cardLongSide = 720;

async function shrink(file: Blob): Promise<BodyInit> {
  const source = sharp(Buffer.from(await file.arrayBuffer()));
  const { width, height } = await source.metadata();
  const scale = Math.min(
    1,
    cardShortSide / Math.min(width, height),
    cardLongSide / Math.max(width, height),
  );
  const resized = await source
    .resize({ width: Math.max(1, Math.round(width * scale)) })
    .webp({ quality: 70 })
    .toBuffer();
  return new Uint8Array(resized);
}

interface Variant {
  readonly contentType: (stored: string) => string;
  readonly body: (file: Blob) => Promise<BodyInit>;
}

const stored: Variant = {
  contentType: (type) => type,
  body: (file) => Promise.resolve(file),
};

const card: Variant = { contentType: () => "image/webp", body: shrink };

async function serve(
  request: Request,
  { params }: Context,
  variant: Variant,
): Promise<Response> {
  const { imageId } = await params;
  const result = await readImage(imageId, request.headers.get("if-none-match"));
  if (!result.ok) {
    return new Response(null, {
      status: result.error.code === "not-found" ? 404 : 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const headers = {
    "Cache-Control": "private, no-cache",
    ETag: `"${imageId}"`,
  };
  return result.value === null
    ? new Response(null, { status: 304, headers })
    : new Response(await variant.body(result.value.bytes), {
        headers: {
          ...headers,
          "Content-Type": variant.contentType(result.value.contentType),
        },
      });
}

export function serveImage(
  request: Request,
  context: Context,
): Promise<Response> {
  return serve(request, context, stored);
}

export function serveCardImage(
  request: Request,
  context: Context,
): Promise<Response> {
  return serve(request, context, card);
}
