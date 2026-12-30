import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestLog } from './request-log';

vi.mock('next/headers', () => ({
  /** テストで使う。proxy.ts が付けるヘッダーを返す */
  headers: async () => new Headers({ 'x-trace-id': 'trace-1', 'x-request-path': '/home' }),
}));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('requestLog', () => {
  it('proxy.ts が付けた trace ID とパスを付けて出す', async () => {
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {});
    (await requestLog()).info({ event: 'something' });
    expect(spy).toHaveBeenCalledExactlyOnceWith(JSON.stringify({ severity: 'INFO', traceId: 'trace-1', path: '/home', event: 'something' }));
  });
});
