import "server-only";
import { readImage } from "./server";

export async function serveImage(
  request: Request,
  { params }: { readonly params: Promise<{ readonly imageId: string }> },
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
    : new Response(result.value.bytes, {
        headers: { ...headers, "Content-Type": result.value.contentType },
      });
}
