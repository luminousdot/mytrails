import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: { optimizePackageImports: ["@once-ui-system/core"] },
  images: {
    // Strava profile photos (signed-in runners' avatars).
    remotePatterns: [
      { protocol: "https", hostname: "dgalywyr863hv.cloudfront.net" },
      { protocol: "https", hostname: "*.cloudfront.net", pathname: "/pictures/athletes/**" },
    ],
  },
};

export default nextConfig;
