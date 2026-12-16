import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: false,
  allowedDevOrigins: ['192.168.1.103'],
  experimental: {
    agentUpgrade: "security",
    proxyClientMaxBodySize: "100mb",
  },
  output: "standalone",
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "storage.yandexcloud.net",
        pathname: "/kanwoo-media-prod/manga/**",
      },
    ],
  },

  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: 'frame-ancestors http://localhost:3000 https://autofill.yandex.ru;',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
