import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Eski adres: sayfanın adı "topluluklar" oldu, paylaşılmış bağlantılar kırılmasın.
  async redirects() {
    return [{ source: "/kulupler", destination: "/topluluklar", permanent: false }];
  },
  // Token taşıyan sayfalar (plan 7.13): token Referer başlığıyla dışarı sızmasın.
  async headers() {
    return ["/sifre-sifirla", "/eposta-dogrula"].map((source) => ({
      source,
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    }));
  },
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
