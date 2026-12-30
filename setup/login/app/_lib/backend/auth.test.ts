import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_COOKIE } from '../auth';
import { HTTP_STATUS } from '../http';
import { PATHS } from '../paths';
import { app } from '.';

vi.mock('../auth/firebase', () => ({
  /** テストで使う。alice のセッションだけを正しいとする */
  firebaseAuth: { /** テストで使う。セッションを確かめる */ verifySession: async (session: string) => (session === 'alice' ? 'alice' : null) },
}));

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('requireAuth', () => {
  it('ログインしていれば uid を渡す', async () => {
    const response = await app.request(PATHS.me, { headers: { cookie: `${SESSION_COOKIE}=alice` } });
    expect(await response.json()).toEqual({ uid: 'alice' });
  });

  it.each(['', `${SESSION_COOKIE}=forged`])('ログインしていなければ 401 で拒む（%s）', async (cookie) => {
    expect((await app.request(PATHS.me, { headers: { cookie } })).status).toBe(HTTP_STATUS.unauthorized);
  });

  it('並べていないパスも、ログインしていなければ拒む', async () => {
    expect((await app.request('/api/unknown')).status).toBe(HTTP_STATUS.unauthorized);
  });
});
