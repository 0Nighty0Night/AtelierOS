import { afterEach, describe, expect, it } from 'vitest';
import { getOrigin } from '@/lib/request-origin';

const spoofed = () =>
  new Request('http://localhost:3000/api/auth/forgot-password', {
    headers: { 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'https' },
  });

describe('getOrigin', () => {
  const original = process.env.NEXT_PUBLIC_APP_URL;
  afterEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = original;
  });

  it('ignoruje podrobiony X-Forwarded-Host, gdy adres aplikacji jest ustawiony', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://atelieros.dev/';
    expect(getOrigin(spoofed())).toBe('https://atelieros.dev');
  });

  it('bez adresu aplikacji buduje origin z nagłówków (dev / tunel)', () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    expect(getOrigin(spoofed())).toBe('https://evil.example');
  });

  it('pomija adres z błędnym schematem (np. literówka htps://)', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'htps://atelieros.dev';
    expect(getOrigin(spoofed())).toBe('https://evil.example');
  });
});
