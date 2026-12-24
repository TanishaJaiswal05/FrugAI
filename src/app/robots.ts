import type { MetadataRoute } from "next";
import { readSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${readSiteUrl()}/sitemap.xml`,
  };
}
