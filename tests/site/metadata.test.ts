import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

afterEach(() => vi.unstubAllEnvs());

describe("robots and sitemap", () => {
  it("point crawlers at the configured public domain", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.frugai.shop");
    expect(robots().sitemap).toBe("https://www.frugai.shop/sitemap.xml");
    expect(sitemap().map((entry) => entry.url)).toEqual([
      "https://www.frugai.shop",
    ]);
  });

  it("keeps API routes out of the index", () => {
    expect(robots().rules).toMatchObject({ disallow: "/api/" });
  });
});
