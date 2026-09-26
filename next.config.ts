import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 静态网页版构建：STATIC_EXPORT=1 bun run build → out/（可直接部署到任意静态空间）
  output: process.env.STATIC_EXPORT ? "export" : "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
