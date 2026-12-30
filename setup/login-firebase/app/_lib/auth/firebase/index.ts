import 'server-only';
import { adminAuth } from '../../firebase/admin';
import { firebaseTarget } from '../../firebase/target';
import { fetchWithRetry, HTTP_METHOD } from '../../http';
import { error as logError, LOG_EVENT } from '../../log';
import { type Auth, SESSION_MAX_AGE_SECONDS } from '..';

/** 利用者の側の理由（期限切れ・無効化・偽物など）で確かめられないときの Firebase のエラー */
const REJECTED_CODES = new Set([
  'auth/argument-error',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/session-cookie-expired',
  'auth/session-cookie-revoked',
  'auth/user-disabled',
  'auth/user-not-found',
]);

/** 利用者の側の理由でなければ、認証の仕組みの障害なので ERROR に出す。確かめる値は出さない */
const reportUnexpected = (thrown: unknown) => {
  const code = (thrown as { code?: string }).code ?? 'unknown';
  if (!REJECTED_CODES.has(code)) logError({ event: LOG_EVENT.authCheckFailed, code });
  return null;
};

/** 約束の層とは互いに読み込み合うので、定数は読み込んだ時点ではなく使うときに読む */
const sessionExpiresIn = () => SESSION_MAX_AGE_SECONDS * 1000;

/** エミュレーターを使っているかを確かめ、使っていなければ例外にする */
const assertEmulator = () => {
  if (firebaseTarget(process.env).kind !== 'emulator') throw new Error('テスト用の機能は、Emulator でしか使えません');
};

/** Emulator の Auth は署名のないカスタムトークンを受け付けるので、ログイン画面を通さずに ID トークンを得られる */
const idTokenFromEmulator = async (uid: string) => {
  const customToken = await adminAuth().createCustomToken(uid);
  const response = await fetchWithRetry(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo`,
    { method: HTTP_METHOD.post, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: customToken, returnSecureToken: true }) },
  );
  const { idToken } = await response.json() as { idToken: string };
  return idToken;
};

export const firebaseAuth: Auth = {
  /** ログインの証明を検証し、ユーザーの uid を返す */
  verifyIdentity: async (proof) => {
    try {
      return (await adminAuth().verifyIdToken(proof, true)).uid;
    }
    catch (thrown) {
      return reportUnexpected(thrown);
    }
  },
  /** 証明からセッションを作る */
  createSession: proof => adminAuth().createSessionCookie(proof, { expiresIn: sessionExpiresIn() }),
  /** セッションを検証し、ユーザーの uid を返す */
  verifySession: async (session) => {
    try {
      return (await adminAuth().verifySessionCookie(session, true)).uid;
    }
    catch (thrown) {
      return reportUnexpected(thrown);
    }
  },
  /** ユーザーのすべてのセッションを無効にする */
  revokeSessions: uid => adminAuth().revokeRefreshTokens(uid),
  /** テスト用にセッションを作る。本番では使えない */
  createSessionForTest: async (uid) => {
    assertEmulator();
    return adminAuth().createSessionCookie(await idTokenFromEmulator(uid), { expiresIn: sessionExpiresIn() });
  },
};
