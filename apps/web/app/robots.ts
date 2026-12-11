import type { MetadataRoute } from "next";

const site = process.env.NEXT_PUBLIC_SITE_URL || "https://pgpilot.in";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/discover", "/pg/", "/city/", "/locality/", "/about", "/contact", "/terms", "/privacy"],
        disallow: ["/dashboard", "/properties", "/tenants", "/bookings", "/finance", "/settings", "/super-admin", "/portal", "/owner", "/tenant", "/api/"],
      },
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
