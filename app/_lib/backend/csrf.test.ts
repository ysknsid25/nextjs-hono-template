import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { HTTP_METHOD, HTTP_STATUS } from '../http';
import { SITE_URL } from '../site';
import { csrf } from './csrf';

const SAME_ORIGIN = 'same-origin';
const app = new Hono().use(csrf).all('/', c => c.text('ok'));

/** テストで使う。指定した方法とヘッダーでリクエストを送る */
const send = (method: string, headers: Record<string, string> = {}) => app.request('/', { method, headers });

describe('csrf', () => {
  it.each([HTTP_METHOD.get, HTTP_METHOD.head])('%s は Origin がなくても通す', async (method) => {
    expect((await send(method)).ok).toBe(true);
  });

  it('自分のオリジンからの POST は通す', async () => {
    expect((await send(HTTP_METHOD.post, { 'origin': SITE_URL.origin, 'sec-fetch-site': SAME_ORIGIN })).ok).toBe(true);
    expect((await send(HTTP_METHOD.post, { origin: SITE_URL.origin })).ok).toBe(true);
  });

  it.each([
    ['Origin がない', {}],
    ['Origin がほかのオリジン', { origin: 'https://evil.example' }],
    ['Origin は同じでも、Sec-Fetch-Site が same-origin でない', { 'origin': SITE_URL.origin, 'sec-fetch-site': 'same-site' }],
    ['Origin がなく、Sec-Fetch-Site だけが same-origin', { 'sec-fetch-site': SAME_ORIGIN }],
  ])('%sときは 403 で拒む', async (_, headers) => {
    expect((await send(HTTP_METHOD.post, headers)).status).toBe(HTTP_STATUS.forbidden);
  });
});
