import { getApps, initializeApp } from '@firebase/app';

const EMULATOR_CONFIG = { apiKey: 'demo', authDomain: 'demo-template-app.firebaseapp.com', projectId: 'demo-template-app' };

/** ブラウザの Firebase のアプリ。本番の設定は公開してよい値だけで、ビルドのときに埋め込まれる */
export const getBrowserApp = () => getApps()[0] ?? initializeApp(process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST
  ? EMULATOR_CONFIG
  : {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    });
