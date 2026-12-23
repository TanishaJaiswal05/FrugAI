import { describe, expect, it } from "vitest";
import { readSiteUrl } from "@/lib/site";

describe("public site URL", () => {
  it("uses the configured HTTPS URL without a trailing slash", () => {
    expect(
      readSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://frugai.example/" }),
    ).toBe("https://frugai.example");
  });

  it("falls back to localhost in local development", () => {
    expect(readSiteUrl({})).toBe("http://localhost:3000");
  });

  it("uses Vercel's production domain when the variable is missing or still localhost", () => {
    const vercel = { VERCEL_PROJECT_PRODUCTION_URL: "frugai.example" };
    expect(readSiteUrl(vercel)).toBe("https://frugai.example");
    expect(
      readSiteUrl({ ...vercel, NEXT_PUBLIC_SITE_URL: "http://localhost:3000" }),
    ).toBe("https://frugai.example");
  });
});
