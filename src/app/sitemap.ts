import type { MetadataRoute } from "next";
import { readSiteUrl } from "@/lib/site";

/** Only the landing page: results live in the browser and reports are unlisted. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: readSiteUrl(), changeFrequency: "weekly", priority: 1 }];
}
