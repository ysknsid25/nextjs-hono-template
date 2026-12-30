import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminAuth } from './admin';

const { initializeApp } = vi.hoisted(() => ({ initializeApp: vi.fn(() => ({})) }));

/** テストで使う。firebase-admin/app を偽物に置き換える */
vi.mock('firebase-admin/app', () => ({ /** テストで使う。アプリの一覧は空にする */ getApps: () => [], initializeApp }));
/** テストで使う。firebase-admin/auth を偽物に置き換える */
vi.mock('firebase-admin/auth', () => ({ /** テストで使う。Auth を偽物に置き換える */ getAuth: () => ({}) }));

afterEach(() => {
  vi.unstubAllEnvs();
  initializeApp.mockClear();
});

describe('Admin SDK の初期化', () => {
  it('本番では、App Hosting が渡す設定とサービスアカウントで初期化する', () => {
    vi.stubEnv('K_SERVICE', 'template-app');
    adminAuth();
    expect(initializeApp).toHaveBeenCalledWith();
  });

  it('本番の外では、Emulator のプロジェクトで初期化する', () => {
    vi.stubEnv('GCLOUD_PROJECT', 'demo-template-app');
    vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST', '127.0.0.1:9099');
    adminAuth();
    expect(initializeApp).toHaveBeenCalledWith({ projectId: 'demo-template-app' });
  });
});
