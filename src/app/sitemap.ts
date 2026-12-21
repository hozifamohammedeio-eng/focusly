import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://focusly-beige.vercel.app/", changeFrequency: "monthly", priority: 1 }, { url: "https://focusly-beige.vercel.app/privacy", changeFrequency: "yearly", priority: 0.3 }, { url: "https://focusly-beige.vercel.app/terms", changeFrequency: "yearly", priority: 0.3 }];
}
