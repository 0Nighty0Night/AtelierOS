import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  turbopack: {
    // Silences the "package-lock.json outside the Git repository" warning
    // by pinning the Turbopack root to this project (not the parent dir,
    // where a stray lockfile lives). `import.meta.dirname` matches the
    // documented Next.js 15+/16 approach for `next.config.ts`.
    root: import.meta.dirname,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'img.buymeacoffee.com',
        pathname: '/button-api/**',
      },
    ],
  },
  allowedDevOrigins: [
    '192.168.8.115',
    '*.ngrok-free.app',
    '*.ngrok-free.dev',
    '*.ngrok.app',
  ],
};

export default nextConfig;
