import { afterEach, describe, expect, it, vi } from 'vitest';

const firebase = vi.hoisted(() => ({
  initializeApp: vi.fn((config: object) => ({ config })),
  initializeAuth: vi.fn(() => ({ name: 'auth' })),
  connectAuthEmulator: vi.fn(),
  /** テストで使う。ID トークンを返す偽物のユーザーを作る */
  signInWithPopup: vi.fn(async () => ({ user: { /** テストで使う。ID トークンを返す */ getIdToken: async () => 'id-token' } })),
  signOut: vi.fn(async () => {}),
}));

/** テストで使う。firebase/app を偽物に置き換える */
vi.mock('@firebase/app', () => ({ /** テストで使う。アプリの一覧は空にする */ getApps: () => [], initializeApp: firebase.initializeApp }));
vi.mock('@firebase/auth', () => ({
  browserPopupRedirectResolver: {},
  inMemoryPersistence: {},
  GithubAuthProvider: class {},
  initializeAuth: firebase.initializeAuth,
  connectAuthEmulator: firebase.connectAuthEmulator,
  signInWithPopup: firebase.signInWithPopup,
  signOut: firebase.signOut,
}));

/** テストで使う。ブラウザ用の認証を、読み込み直して取り出す */
const load = async () => (await import('./browser')).firebaseBrowserAuth;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();
});

describe('firebaseBrowserAuth', () => {
  it('GitHub でログインして ID トークンを返し、ブラウザのログイン状態は捨てる', async () => {
    vi.stubEnv('NEXT_PUBLIC_FIREBASE_PROJECT_ID', 'template-app');
    const auth = await load();
    expect(await auth.signInWithGitHub()).toBe('id-token');
    expect(firebase.signOut).toHaveBeenCalled();
    expect(firebase.initializeApp).toHaveBeenCalledWith(expect.objectContaining({ projectId: 'template-app' }));
    expect(firebase.connectAuthEmulator).not.toHaveBeenCalled();
  });

  it('ログインに失敗しても、ブラウザのログイン状態は捨てる', async () => {
    firebase.signInWithPopup.mockRejectedValueOnce(new Error('popup closed'));
    const auth = await load();
    await expect(auth.signInWithGitHub()).rejects.toThrow('popup closed');
    expect(firebase.signOut).toHaveBeenCalled();
  });

  it('Emulator の設定があれば、Emulator のプロジェクトにつなぐ', async () => {
    vi.stubEnv('NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST', '127.0.0.1:9099');
    const auth = await load();
    await auth.signInWithGitHub();
    await auth.signInWithGitHub();
    expect(firebase.initializeApp).toHaveBeenCalledTimes(1);
    expect(firebase.initializeApp).toHaveBeenCalledWith(expect.objectContaining({ projectId: 'demo-template-app' }));
    expect(firebase.connectAuthEmulator).toHaveBeenCalledWith({ name: 'auth' }, 'http://127.0.0.1:9099', { disableWarnings: true });
  });
});
