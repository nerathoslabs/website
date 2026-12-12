import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The cover's legal line sits bottom-left; keep the dev badge off it.
  devIndicators: { position: "top-left" },
};

export default nextConfig;
