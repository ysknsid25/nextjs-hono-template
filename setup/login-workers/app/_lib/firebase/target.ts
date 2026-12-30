import { alchemist } from '@/alchemy';

type Env = { GCLOUD_PROJECT?: string | undefined; FIREBASE_AUTH_EMULATOR_HOST?: string | undefined; FIREBASE_SERVICE_ACCOUNT?: string | undefined };

export type FirebaseTarget =
  | { kind: 'production'; projectId: string; clientEmail: string; privateKey: string }
  | { kind: 'emulator'; projectId: string; host: string };

/**
 * Workers には本番を見分ける環境変数がないので、サービスアカウントがあれば本番、Emulator の設定があれば手元とする。
 * Emulator は署名のないトークンも通すので、両方があれば起動させない
 */
export const firebaseTarget = (env: Env): FirebaseTarget => {
  const { FIREBASE_AUTH_EMULATOR_HOST: host, FIREBASE_SERVICE_ACCOUNT: account, GCLOUD_PROJECT: projectId } = env;
  if (host) {
    if (account) throw new Error('本番の認証情報と Emulator の設定が混ざっています');
    if (!projectId?.startsWith('demo-')) throw new Error(`Emulator では demo- で始まるプロジェクトを使ってください: ${projectId ?? '(なし)'}`);
    return { kind: 'emulator', projectId, host };
  }
  if (!account) throw new Error('Firebase の設定がありません。手元では npm run dev、本番では FIREBASE_SERVICE_ACCOUNT を登録してください');
  const parsed = alchemist.transmute.serviceAccount(JSON.parse(account));
  return { kind: 'production', projectId: parsed.project_id, clientEmail: parsed.client_email, privateKey: parsed.private_key };
};
