/** 使う Emulator。Firestore や Storage を足すときは、その Emulator の設定もここに並べる */
const EMULATOR_HOSTS = ['FIREBASE_AUTH_EMULATOR_HOST'] as const;

type Env = { [name in (typeof EMULATOR_HOSTS)[number] | 'K_SERVICE' | 'GCLOUD_PROJECT']?: string | undefined };

export type FirebaseTarget = { kind: 'production' } | { kind: 'emulator'; projectId: string };

/**
 * Emulator は署名のないトークンも通すので、本番では使わせない。
 * 逆に本番の外では、手元の認証情報で本物のデータに触れないよう、Emulator 以外を使わせない
 */
export const firebaseTarget = (env: Env): FirebaseTarget => {
  const emulatorHosts = EMULATOR_HOSTS.filter(name => env[name]);

  if (env.K_SERVICE) {
    if (emulatorHosts.length > 0) throw new Error('本番で Emulator の設定が見つかりました');
    return { kind: 'production' };
  }

  if (emulatorHosts.length !== EMULATOR_HOSTS.length) {
    throw new Error('Firebase Emulator が見つかりません。npm run dev か npm run emulators で起動してください');
  }
  const projectId = env.GCLOUD_PROJECT;
  if (!projectId?.startsWith('demo-')) {
    throw new Error(`Emulator では demo- で始まるプロジェクトを使ってください: ${projectId ?? '(なし)'}`);
  }
  return { kind: 'emulator', projectId };
};
