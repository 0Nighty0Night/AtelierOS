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
};

export default nextConfig;
