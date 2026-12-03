import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

// Absolutna ścieżka katalogu, w którym leży ten plik (= root projektu).
// Liczymy z import.meta.url, a nie z process.cwd(), żeby działało też przy
// odpalaniu `next dev` z innego katalogu (np. z monorepo root).
const projectRoot = fileURLToPath(new URL('.', import.meta.url));

const nextConfig: NextConfig = {
  // Bez tego Turbo narzeka na package-lock.json w katalogu wyżej
  // (/home/_Nighty_Night), który jest poza repo projektu.
  turbopack: {
    root: projectRoot,
  },
  // Next.js 16 blokuje domyślnie HMR i inne zasoby dev z obcych originów.
  // Ten wpis przywraca hot reload przy dostępie po LAN-owym IP.
  // Uwaga: IP z DHCP — po zmianie sieci prawdopodobnie trzeba zaktualizować.
  allowedDevOrigins: ['192.168.8.115'],
};

export default nextConfig;
