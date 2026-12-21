import type { NextConfig } from "next";

// Keep third-party sign-in and checkout popups available while blocking framing.
const pagePolicy = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: pagePolicy },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Security-Policy",
            value: `${pagePolicy}; default-src 'self'; script-src 'self'`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
