import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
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
