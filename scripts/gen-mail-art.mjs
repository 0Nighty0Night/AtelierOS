// Generuje grafikę nagłówka maili: `node scripts/gen-mail-art.mjs` → public/mail/banner.png
import sharp from 'sharp';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400" viewBox="0 0 1200 400">
  <defs>
    <radialGradient id="g" cx="50%" cy="45%" r="70%">
      <stop offset="0" stop-color="#fffdf8"/><stop offset="1" stop-color="#efe6d4"/>
    </radialGradient>
    <radialGradient id="b" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#b2603e" stop-opacity=".28"/><stop offset="1" stop-color="#b2603e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="400" fill="url(#g)"/>
  <circle cx="600" cy="200" r="260" fill="url(#b)"/>
  <g fill="none" stroke="#7d5a34" stroke-opacity=".28">
    <circle cx="600" cy="200" r="130" stroke-width="2"/>
    <circle cx="600" cy="200" r="190" stroke-width="1.5"/>
    <circle cx="600" cy="200" r="250" stroke-width="1"/>
  </g>
  <g stroke="#7d5a34" stroke-opacity=".3" stroke-width="2">
    <line x1="60" y1="200" x2="400" y2="200"/><line x1="800" y1="200" x2="1140" y2="200"/>
  </g>
  <g transform="translate(540 104) scale(.234)">
    <rect width="512" height="512" rx="112" fill="#fbf8f1" stroke="#7d5a34" stroke-opacity=".35" stroke-width="6"/>
    <path fill="#7d5a34" d="M254 112H286L384 394H340L262 176L150 394H134Z"/>
    <path d="M182 318Q262 300 344 312" fill="none" stroke="#b2603e" stroke-width="22" stroke-linecap="round"/>
  </g>
  <text x="600" y="296" text-anchor="middle" font-family="Georgia, 'DejaVu Serif', serif" font-size="46" fill="#2a211a">Atelier OS</text>
  <text x="600" y="336" text-anchor="middle" font-family="'DejaVu Sans Mono', monospace" font-size="15" letter-spacing="7" fill="#8a7a64">PAPIER · TUSZ · PRAKTYKA</text>
</svg>`;
await sharp(Buffer.from(svg)).png().toFile('public/mail/banner.png');
await sharp('public/icons/atelier.svg').resize(96, 96).png().toFile('public/mail/mark.png');
console.log('ok');
