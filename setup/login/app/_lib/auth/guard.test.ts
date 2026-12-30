import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LOG_EVENT } from '../log';
import { PATHS } from '../paths';
import { withAuth } from './guard';

const state = vi.hoisted(() => ({ cookie: undefined as string | undefined }));

const VALID_SESSION = 'session-of-alice';

vi.mock('next/headers', () => ({
  /** テストで使う。proxy.ts が付ける trace ID を返す */
  headers: async () => new Headers({ 'x-trace-id': 'trace-1', 'x-request-path': '/home' }),
  /** テストで使う。Cookie の入れ物を偽物に置き換える */
  cookies: async () => ({ /** テストで使う。Cookie を名前で読む */ get: (name: string) => (name === '__session' && state.cookie ? { value: state.cookie } : undefined) }),
}));

vi.mock('next/navigation', () => ({
  /** テストで使う。リダイレクトを例外として記録する */
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

vi.mock('./firebase', () => ({
  /** テストで使う。セッションを検証した結果を返す */
  firebaseAuth: { /** テストで使う。セッションを検証した結果を返す */ verifySession: async (session: string) => (session === VALID_SESSION ? 'alice' : null) },
}));

beforeEach(() => {
  state.cookie = VALID_SESSION;
});

describe('withAuth', () => {
  it('trace ID・パス・uid を INFO に出し、確かめられなければ WARNING にする', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await withAuth(async () => null)();
    expect(info).toHaveBeenCalledWith(JSON.stringify({ severity: 'INFO', traceId: 'trace-1', path: '/home', event: LOG_EVENT.authVerified, uid: 'alice' }));
    state.cookie = undefined;
    await expect(withAuth(async () => null)()).rejects.toThrow();
    expect(warn).toHaveBeenCalledWith(JSON.stringify({ severity: 'WARNING', traceId: 'trace-1', path: '/home', event: LOG_EVENT.authRejected }));
    vi.restoreAllMocks();
  });

  it('セッションが正しければ、uid と引数をコールバックへ渡し、その戻り値を返す', async () => {
    const callback = vi.fn(async ({ uid }: { uid: string }, a: number, b: string) => `${uid}:${a}:${b}`);
    await expect(withAuth(callback)(1, 'x')).resolves.toBe('alice:1:x');
  });

  it.each([
    ['cookie がない', () => { state.cookie = undefined; }],
    ['偽物のセッション', () => { state.cookie = 'forged'; }],
  ])('%sときは、コールバックを呼ばずにログインへ移す', async (_, arrange) => {
    arrange();
    const callback = vi.fn(async () => 'done');
    await expect(withAuth(callback)()).rejects.toThrow(`redirect:${PATHS.login}`);
    expect(callback).not.toHaveBeenCalled();
  });
});
