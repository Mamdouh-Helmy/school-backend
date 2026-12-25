import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/api/uploads/"], disallow: "/api/" },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
