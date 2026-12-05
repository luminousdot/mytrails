import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: { optimizePackageImports: ["@once-ui-system/core"] },
  images: {
    // Profile photos of signed-in people: Strava and Google.
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/photo-*" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "dgalywyr863hv.cloudfront.net" },
      { protocol: "https", hostname: "*.cloudfront.net", pathname: "/pictures/athletes/**" },
    ],
  },
};

export default nextConfig;
