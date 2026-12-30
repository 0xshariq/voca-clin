import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/learn",
        "/institution$",
        "/institution?",
        "/institution/",
        "/account",
        "/api",
        "/sign-in",
        "/sign-up",
      ],
    },
    sitemap: "https://vocaclin.cv/sitemap.xml",
  };
}
