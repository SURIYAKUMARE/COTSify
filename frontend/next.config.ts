import type { NextConfig } from "next";
import path from "path";

const BACKEND_INTERNAL_URL = process.env.BACKEND_INTERNAL_URL?.trim();

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
    ],
    unoptimized: true,
  },
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  async rewrites() {
    if (!BACKEND_INTERNAL_URL) {
      return {
        beforeFiles: [],
        afterFiles: [],
        fallback: [],
      };
    }
    return {
      beforeFiles: [
        {
          source: "/api/:path*",
          destination: `${BACKEND_INTERNAL_URL}/api/:path*`,
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@": path.resolve(__dirname),
    };
    return config;
  },
};

export default nextConfig;
