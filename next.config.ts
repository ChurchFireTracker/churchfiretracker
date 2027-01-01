import type { NextConfig } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const cesiumVersion = JSON.parse(
  readFileSync(join(process.cwd(), "node_modules", "cesium", "package.json"), "utf8"),
).version as string;

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_CESIUM_VERSION: cesiumVersion,
  },
};

export default nextConfig;
