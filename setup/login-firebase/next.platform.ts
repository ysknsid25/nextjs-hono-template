import { browserFirebaseEnv } from './app/_lib/firebase/webapp-config';

/** 動かす先ごとの Next.js の設定。App Hosting がビルドのときに渡す設定から、ブラウザに埋め込む値を返す */
export const platformEnv: Record<string, string> = browserFirebaseEnv(process.env.FIREBASE_WEBAPP_CONFIG);
