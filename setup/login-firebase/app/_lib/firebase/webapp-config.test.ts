import { describe, expect, it } from 'vitest';
import { browserFirebaseEnv } from './webapp-config';

const CONFIG = JSON.stringify({
  apiKey: 'api-key',
  authDomain: 'template-app.firebaseapp.com',
  projectId: 'template-app',
  storageBucket: 'template-app.firebasestorage.app',
  messagingSenderId: '123',
  appId: '1:123:web:abc',
});

describe('browserFirebaseEnv', () => {
  it('App Hosting が渡す設定から、ブラウザで使う値だけを取り出す', () => {
    expect(browserFirebaseEnv(CONFIG)).toEqual({
      NEXT_PUBLIC_FIREBASE_API_KEY: 'api-key',
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'template-app.firebaseapp.com',
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'template-app',
      NEXT_PUBLIC_FIREBASE_APP_ID: '1:123:web:abc',
    });
  });

  it('設定がなければ何も埋め込まない（手元と CI では Emulator を使う）', () => {
    expect(browserFirebaseEnv(undefined)).toEqual({});
  });

  it('設定が壊れていたら、ビルドを止める', () => {
    expect(() => browserFirebaseEnv('{"apiKey":1}')).toThrow();
    expect(() => browserFirebaseEnv('not json')).toThrow();
  });
});
