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
    .toBuffer();
  return new Uint8Array(resized);
}

async function serve(
  request: Request,
  { params }: Context,
  body: (file: Blob) => Promise<BodyInit>,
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
    : new Response(await body(result.value.bytes), {
        headers: { ...headers, "Content-Type": result.value.contentType },
      });
}

export function serveImage(
  request: Request,
  context: Context,
): Promise<Response> {
  return serve(request, context, (file) => Promise.resolve(file));
}

export function serveCardImage(
  request: Request,
  context: Context,
): Promise<Response> {
  return serve(request, context, shrink);
}
