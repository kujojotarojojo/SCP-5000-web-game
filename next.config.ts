import type { NextConfig } from "next";

const isStaticExport = !!process.env.STATIC_EXPORT;

const nextConfig: NextConfig = {
  // 静态网页版构建：STATIC_EXPORT=1 bun run build → out/（可直接部署到任意静态空间）
  output: isStaticExport ? "export" : "standalone",
  // 静态导出使用相对路径：解压后双击 index.html、或从任意子目录起服务器均可游玩
  ...(isStaticExport ? { assetPrefix: "./" } : {}),
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
