// Vitest stub for Next.js' magic `server-only` import.
//
// `server-only` is not a real npm package — Next.js rewrites the import at
// build time so that any *client* bundle that transitively imports a
// server-only module throws. Under vitest the import has to resolve to
// *something*, so `vitest.config.ts` aliases `server-only` to this file.
//
// Any test or module that does `import 'server-only'` and lands here just
// gets a no-op — a safe stand-in for the server runtime check.
export {};
