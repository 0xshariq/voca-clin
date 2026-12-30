import type { MetadataRoute } from "next";
import { articles, openings } from "@/features/website/website-content";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "/",
    "/about",
    "/products",
    "/blog",
    "/careers",
    "/contact",
    "/partners",
    "/testimonials",
    "/faq",
    "/institutions/enquiry",
    ...articles.map((a) => "/blog/" + a.slug),
    ...openings.map((o) => "/careers/" + o.slug),
  ].map((path) => ({ url: new URL(path, "https://vocaclin.cv").href }));
}
