import { cache } from 'react';
import { firebaseAuth } from './firebase';

export type Auth = {
  /** ブラウザでのログインで得た証明を確かめ、ユーザーの ID を返す。正しくなければ null */
  verifyIdentity: (proof: string) => Promise<string | null>;
  /** ログインの証明から、cookie に入れるセッションを作る */
  createSession: (proof: string) => Promise<string>;
  /** ログインしているユーザーの ID を返す。正しくないセッションなら null */
  verifySession: (session: string) => Promise<string | null>;
  /** そのユーザーのセッションを、すべて使えなくする */
  revokeSessions: (uid: string) => Promise<void>;
  /** ログイン画面を通さずに、指定したユーザーのセッションを作る。テストのためだけに使い、本番では使えない */
  createSessionForTest: (uid: string) => Promise<string>;
};

/** 認証の仕組みを替えるときは、ここだけを新しい実装に向ける */
export const auth: Auth = firebaseAuth;

/** Firebase Hosting では、この名前の cookie だけがサーバーへ届く。どこで動かしても同じ名前にそろえておく */
export const SESSION_COOKIE = '__session';

export const SESSION_MAX_AGE_SECONDS = 5 * 24 * 60 * 60;

/** 認証の契約で使う資格情報 */
export type SessionCredential = { session: string | undefined };

/**
 * セッションの cookie の値を確かめ、ユーザーの uid を返す。だめなら null。
 * 1 回のリクエストで何度呼ばれても、認証の仕組みへの問い合わせは 1 回にする
 */
export const verifySessionCookie = cache(async (value: string | undefined): Promise<string | null> => {
  if (!value) return null;

  return auth.verifySession(value);
});
