import 'server-only';
import { decodeJwt, errors, type JWTPayload, jwtVerify, UnsecuredJWT } from 'jose';
import { type FirebaseTarget, firebaseTarget } from '../../firebase/target';
import { fetchWithRetry, HTTP_METHOD } from '../../http';
import { error as logError, LOG_EVENT } from '../../log';
import { type Auth, SESSION_MAX_AGE_SECONDS } from '..';
import { ALGORITHM, callAdmin, identityToolkitUrl, publicKeyFrom } from './google';

/** 2 種類のトークンの、発行者と公開鍵 */
const TOKEN_KINDS = {
  idToken: {
    issuer: 'https://securetoken.google.com/',
    certificates: 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  },
  session: {
    issuer: 'https://session.firebase.google.com/',
    certificates: 'https://www.googleapis.com/identitytoolkit/v3/relyingparty/publicKeys',
  },
} as const;

const CUSTOM_TOKEN_AUDIENCE = 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit';

type Kind = keyof typeof TOKEN_KINDS;
type Account = { users?: { disabled?: boolean; validSince?: string }[] };

/** 署名・発行者・宛先・期限を確かめて、中身を返す。Emulator のトークンには署名がないので、署名のほかを確かめる */
const claimsOf = async (target: FirebaseTarget, kind: Kind, token: string): Promise<JWTPayload> => {
  const expected = { issuer: `${TOKEN_KINDS[kind].issuer}${target.projectId}`, audience: target.projectId };
  if (target.kind === 'production') {
    const { payload } = await jwtVerify(token, publicKeyFrom(TOKEN_KINDS[kind].certificates), { ...expected, algorithms: [ALGORITHM] });
    return payload;
  }
  const payload = decodeJwt(token);
  if (payload.iss !== expected.issuer || payload.aud !== expected.audience || (payload.exp ?? 0) * 1000 <= Date.now()) {
    throw new errors.JWTInvalid();
  }
  return payload;
};

/** トークンを確かめ、ユーザーが無効化・削除・失効していなければ uid を返す */
const uidOf = async (kind: Kind, token: string) => {
  try {
    const target = firebaseTarget(process.env);
    const { sub, auth_time: authTime } = await claimsOf(target, kind, token);
    if (!sub || typeof authTime !== 'number') return null;
    const user = (await callAdmin<Account>(target, '/accounts:lookup', { localId: [sub] })).users?.[0];
    if (!user || user.disabled || authTime < Number(user.validSince ?? 0)) return null;
    return sub;
  }
  catch (thrown) {
    /** 利用者の側の理由（偽物・期限切れなど）でなければ、認証の仕組みの障害なので ERROR に出す。確かめる値は出さない */
    if (!(thrown instanceof errors.JOSEError)) {
      logError({ event: LOG_EVENT.authCheckFailed, errorName: thrown instanceof Error ? thrown.name : 'unknown' });
    }
    return null;
  }
};

/** ID トークンから、セッションの cookie の値を作る */
const createSession = async (proof: string) => {
  const { sessionCookie } = await callAdmin<{ sessionCookie: string }>(
    firebaseTarget(process.env),
    ':createSessionCookie',
    { idToken: proof, validDuration: String(SESSION_MAX_AGE_SECONDS) },
  );
  return sessionCookie;
};

/** Emulator の Auth は署名のないカスタムトークンを受け付けるので、ログイン画面を通さずに ID トークンを得られる */
const idTokenFromEmulator = async (uid: string) => {
  const target = firebaseTarget(process.env);
  if (target.kind !== 'emulator') throw new Error('テスト用の機能は、Emulator でしか使えません');
  const account = `test@${target.projectId}.iam.gserviceaccount.com`;
  const customToken = new UnsecuredJWT({ uid })
    .setIssuer(account)
    .setSubject(account)
    .setAudience(CUSTOM_TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('1h')
    .encode();
  const response = await fetchWithRetry(
    `${identityToolkitUrl(target)}/v1/accounts:signInWithCustomToken?key=demo`,
    { method: HTTP_METHOD.post, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: customToken, returnSecureToken: true }) },
  );
  const { idToken } = await response.json() as { idToken: string };
  return idToken;
};

/** firebase-admin は Workers で動かないので、トークンの検証と REST の API で同じことをする */
export const firebaseAuth: Auth = {
  /** ログインの証明を検証し、ユーザーの uid を返す */
  verifyIdentity: proof => uidOf('idToken', proof),
  createSession,
  /** セッションを検証し、ユーザーの uid を返す */
  verifySession: session => uidOf('session', session),
  /** この時刻より前のログインを、すべて使えなくする */
  revokeSessions: async (uid) => {
    await callAdmin(firebaseTarget(process.env), '/accounts:update', { localId: uid, validSince: String(Math.floor(Date.now() / 1000)) });
  },
  /** テスト用にセッションを作る。本番では使えない */
  createSessionForTest: async uid => createSession(await idTokenFromEmulator(uid)),
};
