import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { emailLinkDestinations } from "./destinations";
import { confirmEmailLink } from "./server";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const result = await confirmEmailLink(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  const location = result.ok
    ? emailLinkDestinations[result.value.type]
    : emailLinkDestinations.failed;
  return new NextResponse(null, {
    status: 303,
    headers: { location, "cache-control": "no-store" },
  });
}
