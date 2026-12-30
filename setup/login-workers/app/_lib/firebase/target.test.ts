import { describe, expect, it } from 'vitest';
import { firebaseTarget } from './target';

const EMULATOR_ENV = { GCLOUD_PROJECT: 'demo-template-app', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' };
const ACCOUNT = JSON.stringify({ project_id: 'template-app', client_email: 'a@example.com', private_key: 'key' });

describe('firebaseTarget', () => {
  it('サービスアカウントがあれば、本物の Firebase につなぐ', () => {
    expect(firebaseTarget({ FIREBASE_SERVICE_ACCOUNT: ACCOUNT })).toEqual({ kind: 'production', projectId: 'template-app', clientEmail: 'a@example.com', privateKey: 'key' });
  });

  it('Emulator の設定があれば、Emulator につなぐ', () => {
    expect(firebaseTarget(EMULATOR_ENV)).toEqual({ kind: 'emulator', projectId: 'demo-template-app', host: '127.0.0.1:9099' });
  });

  it.each([
    ['両方が混ざっている', { ...EMULATOR_ENV, FIREBASE_SERVICE_ACCOUNT: ACCOUNT }],
    ['どちらもない', {}],
    ['demo- でないプロジェクトの Emulator', { ...EMULATOR_ENV, GCLOUD_PROJECT: 'real-project' }],
    ['プロジェクトのない Emulator', { FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' }],
    ['壊れたサービスアカウント', { FIREBASE_SERVICE_ACCOUNT: '{}' }],
  ])('%sときは起動させない', (_, env) => {
    expect(() => firebaseTarget(env)).toThrow();
  });
});
