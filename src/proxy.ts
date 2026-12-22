import { createReportProxy } from "@/lib/reports/proxy";

/**
 * `/report/[id]` is rendered with Cache Components, which sends a shell with
 * a 200 status before a request-time notFound() check can run. To return a
 * real 404 for malformed or missing share links, the existence check happens
 * here in Proxy (Node.js runtime), before the page streams. Proxy runs only
 * for the share page itself, not its OG image route.
 */
export const proxy = createReportProxy();

export const config = {
  matcher: "/report/:id",
};
