import { alchemist } from '../../../alchemy';

/** App Hosting がビルドのときに渡すブラウザ用の Firebase の設定から、ブラウザに埋め込む値だけを取り出す。どれも公開してよい値 */
export const browserFirebaseEnv = (raw: string | undefined): Record<string, string> => {
  if (!raw) return {};
  const config = alchemist.transmute.firebaseWebApp(JSON.parse(raw));
  return {
    NEXT_PUBLIC_FIREBASE_API_KEY: config.apiKey,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: config.authDomain,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: config.projectId,
    ...(config.appId && { NEXT_PUBLIC_FIREBASE_APP_ID: config.appId }),
  };
};
