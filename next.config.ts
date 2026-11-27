import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["josephs-macbook-pro.tail9d5e0.ts.net", "100.99.36.92"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
