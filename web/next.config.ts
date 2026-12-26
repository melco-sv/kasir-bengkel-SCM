import type { NextConfig } from "next";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8081";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Hanya untuk Docker: `next start` yang dipakai jalankan-kasir.ps1 tidak mendukung bentuk ini.
  output: process.env.NEXT_STANDALONE ? "standalone" : undefined,
  turbopack: {
    // Tanpa ini, folder Laravel di atasnya dianggap akar proyek dan pengaturan CSS lamanya ikut terpakai.
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Browser hanya berbicara dengan Next.js; API Rust tidak perlu dibuka ke jaringan.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
