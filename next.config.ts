import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // lets a production build run next to `npm run dev` (NEXT_DIST_DIR=.next-build)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    // Client vignettes may reference photos hosted anywhere (Drive, CDN, own domain).
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  // Sandbox/preview hosts serve the dev server behind a proxy.
  allowedDevOrigins: ["*.e2b.app", "localhost"],
};

export default nextConfig;
