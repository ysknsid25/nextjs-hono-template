import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('SITE_URL', () => {
  it('環境変数の URL を使う', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://example.com');
    const { SITE_URL } = await import('./site');
    expect(SITE_URL.href).toBe('https://example.com/');
  });

  it('環境変数がなければ、手元の開発サーバーの URL を使う', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', undefined);
    const { SITE_URL } = await import('./site');
    expect(SITE_URL.href).toBe('http://localhost:3000/');
  });
});
