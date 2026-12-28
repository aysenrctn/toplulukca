import type { NextConfig } from "next";

// Backend'in adresi. Yalnızca sunucuda okunur ve derlemede sabitlenir; değişirse yeniden derlenir.
const apiOrigin = (process.env.API_ORIGIN || "http://localhost:3000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Sunucu kodu da aynı adresi kullanır (lib/page-info.ts); çalışan imajda ortam değişkeni yoktur.
  env: { API_ORIGIN: apiOrigin },
  // Eski adres: sayfanın adı "topluluklar" oldu, paylaşılmış bağlantılar kırılmasın.
  async redirects() {
    return [{ source: "/kulupler", destination: "/topluluklar", permanent: false }];
  },
  // API siteyle aynı adresten çağrılır; oturum cookie'si ve Origin kontrolü buna dayanır (plan 7.2.2).
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${apiOrigin}/api/v1/:path*` }];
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
