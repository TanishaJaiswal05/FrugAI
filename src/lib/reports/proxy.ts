import { NextResponse, type NextRequest } from "next/server";
import { isValidReportId } from "../leads/schema";
import { loadPublicReport, type PublicReportResult } from "./public";

type ReportLoader = (id: string) => Promise<PublicReportResult>;

/**
 * Build the `/report/:id` Proxy handler with an injectable report loader for
 * tests. Cache Components sends a 200 shell before a request-time notFound()
 * check can run, so the existence check happens here, before streaming.
 */
export function createReportProxy(load: ReportLoader = loadPublicReport) {
  return async function reportProxy(
    request: NextRequest,
  ): Promise<NextResponse> {
    const id = request.nextUrl.pathname.split("/")[2] ?? "";
    if (!isValidReportId(id)) return rewriteNotFound(request);

    const result = await load(id);
    if (result.status === "not_found") return rewriteNotFound(request);

    // "unavailable" (storage not configured or down) passes through so the
    // page can show its honest "share links unavailable" message.
    return NextResponse.next();
  };
}

function rewriteNotFound(request: NextRequest): NextResponse {
  return NextResponse.rewrite(new URL("/_not-found", request.url), {
    status: 404,
  });
}
