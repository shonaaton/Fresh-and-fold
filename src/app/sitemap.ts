import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const url = siteUrl();
  const lastModified = new Date();
  return [
    { url: `${url}/about`, lastModified, changeFrequency: "monthly", priority: 1 },
    { url: `${url}/contact`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${url}/privacy`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${url}/login`, lastModified, changeFrequency: "yearly", priority: 0.2 },
  ];
}
