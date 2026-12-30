import 'server-only';
import { type App, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { firebaseTarget } from './target';

/** 本番では App Hosting が渡す設定（FIREBASE_CONFIG）と、実行中のサービスアカウントを使う */
const app = (): App => {
  const existing = getApps()[0];
  if (existing) return existing;

  const target = firebaseTarget(process.env);
  return target.kind === 'production' ? initializeApp() : initializeApp({ projectId: target.projectId });
};

/** 管理用の認証を返す */
export const adminAuth = () => getAuth(app());
