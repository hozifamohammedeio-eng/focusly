import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Next 16.4+ writes upgrade instructions for AI agents into AGENTS.md by default; upgrades here are decided by a person.
  experimental: { agentUpgrade: false },
  async redirects() {
    return [{
      // The old "More" page (a plain link list) was replaced by the dock, the section tabs and Me.
      // Me (/app/statistics) is the closest page: it holds Challenges, Achievements and Profile,
      // which were most of that list. Permanent (308) so bookmarks and search results move over.
      source: "/app/more",
      destination: "/app/statistics",
      permanent: true,
    }];
  },
  async headers() {
    return [{
      source: "/sw.js",
      headers: [
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
      ],
    }, {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
        ...(process.env.NODE_ENV === "production"
          ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]
          : []),
      ],
    }];
  },
};

export default nextConfig;
