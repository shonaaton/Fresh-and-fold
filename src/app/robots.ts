import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const url = siteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: ["/$", "/about", "/contact", "/privacy", "/login", "/llms.txt", "/index.md"],
      // The staff portal holds customer records and is login-only.
      disallow: ["/customers", "/orders", "/payments", "/expenses", "/inventory", "/reports", "/services", "/settings", "/staff", "/receipt"],
    },
    sitemap: `${url}/sitemap.xml`,
    host: url,
  };
}
