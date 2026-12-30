import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PATHS } from '../_lib/paths';
import { signIn, signOut } from './session';

const state = vi.hoisted(() => ({
  cookies: new Map<string, { value: string; options?: object }>(),
  identity: null as string | null,
  revoked: [] as string[],
  revalidated: [] as [string, string | undefined][],
}));

vi.mock('next/headers', () => ({
  /** テストで使う。proxy.ts が付ける trace ID を返す */
  headers: async () => new Headers({ 'x-trace-id': 'trace-1' }),
  /** テストで使う。Cookie の入れ物を偽物に置き換える */
  cookies: async () => ({
    /** テストで使う。Cookie を名前で読む */
    get: (name: string) => state.cookies.get(name),
    /** テストで使う。Cookie を値と設定付きで書き込む */
    set: (name: string, value: string, options: object) => state.cookies.set(name, { value, options }),
    /** テストで使う。Cookie を名前で消す */
    delete: (name: string) => state.cookies.delete(name),
  }),
}));

vi.mock('next/cache', () => ({
  /** テストで使う。描き直すように頼んだパスを記録する */
  revalidatePath: (path: string, type?: string) => {
    state.revalidated.push([path, type]);
  },
}));

vi.mock('next/navigation', () => ({
  /** テストで使う。リダイレクトを例外として記録する */
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

vi.mock('../_lib/auth', () => ({
  SESSION_COOKIE: '__session',
  SESSION_MAX_AGE_SECONDS: 60,
  auth: {
    /** テストで使う。証明を検証した結果を返す */
    verifyIdentity: async (proof: string) => (proof === 'valid' ? state.identity : null),
    /** テストで使う。セッションを作る */
    createSession: async () => 'session-value',
    /** テストで使う。セッションを検証した結果を返す */
    verifySession: async (session: string) => (session === 'session-value' ? state.identity : null),
    /** テストで使う。ユーザーのすべてのセッションを無効にする */
    revokeSessions: async (uid: string) => {
      state.revoked.push(uid);
    },
  },
}));

beforeEach(() => {
  state.cookies.clear();
  state.identity = 'alice';
  state.revoked = [];
  state.revalidated = [];
});

describe('signIn', () => {
  it('本人と確かめられたユーザーには、httpOnly の cookie でセッションを渡す', async () => {
    await expect(signIn({ token: 'valid' })).rejects.toThrow('redirect:');
    expect(state.cookies.get('__session')).toEqual({
      value: 'session-value',
      options: { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 },
    });
  });

  it('ヘッダーなどアプリの共通の部分を描き直させてから進む（同じレイアウトの画面へ移るので、そのままだとログインする前のまま残る）', async () => {
    await expect(signIn({ token: 'valid' })).rejects.toThrow('redirect:');
    expect(state.revalidated).toEqual([[PATHS.lp, 'layout']]);
  });

  it('ログインできたら、ログインした人の入口へ進む', async () => {
    await expect(signIn({ token: 'valid' })).rejects.toThrow(`redirect:${PATHS.home}`);
  });

  it('正しくないログインの証明は断る', async () => {
    await expect(signIn({ token: 'forged' })).rejects.toThrow(`redirect:${PATHS.loginFailed}`);
    await expect(signIn({ token: 1 })).rejects.toThrow(`redirect:${PATHS.loginFailed}`);
    expect(state.cookies.size).toBe(0);
  });
});

describe('signOut', () => {
  it('セッションを無効にして cookie を消し、入口へ戻る', async () => {
    state.cookies.set('__session', { value: 'session-value' });
    await expect(signOut()).rejects.toThrow('redirect:/');
    expect(state.revoked).toEqual(['alice']);
    expect(state.cookies.size).toBe(0);
  });

  it('ログインしていなくても、cookie を消して入口へ戻る', async () => {
    state.cookies.set('__session', { value: 'forged' });
    await expect(signOut()).rejects.toThrow('redirect:/');
    expect(state.revoked).toEqual([]);
    expect(state.cookies.size).toBe(0);
  });
});
