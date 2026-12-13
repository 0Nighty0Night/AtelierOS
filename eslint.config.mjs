import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Wzorzec „wczytaj dane / localStorage przy montowaniu” jest w całej
      // apce (~50 miejsc). Ostrzeżenie zamiast błędu: przepisanie to osobny
      // refaktor, a nie naprawa błędu.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  globalIgnores(['.next/**', 'next-env.d.ts', 'public/sw.js', 'playwright-report/**', 'test-results/**']),
]);
