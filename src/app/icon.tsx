import { ImageResponse } from 'next/og';

// 192 = wielokrotność 48 px, której wymaga Google dla favicony w wynikach wyszukiwania.
export const size = { width: 192, height: 192 };
export const contentType = 'image/png';

/** Favicona: ciemny brąz z kremowym „A” — widoczna na białej karcie wyników (kremowa znikała). */
export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#7d5a34' }}>
        <svg width="192" height="192" viewBox="0 0 512 512">
          <path fill="#fbf8f1" d="M254 112H286L384 394H340L262 176L150 394H134Z" />
          <path d="M182 318Q262 300 344 312" fill="none" stroke="#e0a07a" strokeWidth="24" strokeLinecap="round" />
        </svg>
      </div>
    ),
    size
  );
}
