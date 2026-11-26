import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["mongoose", "googleapis", "bcryptjs"],
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
