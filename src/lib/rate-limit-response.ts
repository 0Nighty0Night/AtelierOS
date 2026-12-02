import 'server-only';
import { NextResponse } from 'next/server';
import { RATE_LIMITED } from '@/lib/api-errors';
import type { RateLimitResult } from '@/lib/rate-limit';

/**
 * Builds the standard 429 response. Lives in its own module so
 * `rate-limit.ts` stays framework-free and importable by unit tests without
 * pulling `'server-only'` (which throws outside a React Server Component
 * context, including under vitest / jsdom).
 */
export function rateLimitResponse(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    { error: RATE_LIMITED },
    {
      status: 429,
      headers: {
        'Retry-After': String(result.retryAfterSeconds),
        'X-RateLimit-Limit': String(result.limit),
        'X-RateLimit-Remaining': '0',
      },
    }
  );
}
