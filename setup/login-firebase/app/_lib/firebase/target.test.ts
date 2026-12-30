import { describe, expect, it } from 'vitest';
import { firebaseTarget } from './target';

const EMULATOR_ENV = { GCLOUD_PROJECT: 'demo-template-app', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' };

describe('firebaseTarget', () => {
  it('本番（Cloud Run）では、本物の Firebase につなぐ', () => {
    expect(firebaseTarget({ K_SERVICE: 'template-app' })).toEqual({ kind: 'production' });
  });

  it('本番で Emulator の設定が混ざっていたら、起動させない', () => {
    expect(() => firebaseTarget({ K_SERVICE: 'template-app', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' })).toThrow();
  });

  it('本番の外では、Emulator につなぐ', () => {
    expect(firebaseTarget(EMULATOR_ENV)).toEqual({ kind: 'emulator', projectId: 'demo-template-app' });
  });

  it('本番の外で Emulator の設定が欠けていたら、本物の Firebase につながないよう起動させない', () => {
    expect(() => firebaseTarget({ ...EMULATOR_ENV, FIREBASE_AUTH_EMULATOR_HOST: undefined })).toThrow();
  });

  it('Emulator でも、demo- で始まらないプロジェクトは使わない', () => {
    expect(() => firebaseTarget({ ...EMULATOR_ENV, GCLOUD_PROJECT: 'real-project' })).toThrow();
    expect(() => firebaseTarget({ ...EMULATOR_ENV, GCLOUD_PROJECT: undefined })).toThrow();
  });
});
