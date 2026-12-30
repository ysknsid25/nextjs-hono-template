import 'server-only';
import { errors, importPKCS8, importX509, type JWTHeaderParameters, SignJWT } from 'jose';
import type { FirebaseTarget } from '../../firebase/target';
import { FETCH_DEFAULTS, fetchWithRetry, HTTP_METHOD } from '../../http';

type Production = Extract<FirebaseTarget, { kind: 'production' }>;

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/identitytoolkit';
const IDENTITY_TOOLKIT = 'https://identitytoolkit.googleapis.com';
/** Emulator が、管理者の権限として受け付けるトークン */
const EMULATOR_ADMIN_TOKEN = 'owner';
export const ALGORITHM = 'RS256';
/** 期限の直前のアクセストークンは使わない */
const TOKEN_MARGIN_MS = 60_000;

/**
 * Workers では、あるリクエストで始めた通信をほかのリクエストで待てないので、
 * Promise ではなく、受け取った値だけを覚える
 */
const accessTokens = new Map<string, { value: string; expiresAt: number }>();
const certificates = new Map<string, { value: Record<string, string>; expiresAt: number }>();

/** 失敗の応答を例外にして、本文を JSON で読む */
const jsonOf = async <T>(response: Response) => {
  if (!response.ok) throw new Error(`Google の API が失敗しました: ${response.status}`);
  return await response.json() as T;
};

/** サービスアカウントの鍵で署名して、アクセストークンを受け取る */
const accessToken = async ({ clientEmail, privateKey }: Production) => {
  const cached = accessTokens.get(clientEmail);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const assertion = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: ALGORITHM })
    .setIssuer(clientEmail)
    .setAudience(TOKEN_URL)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(await importPKCS8(privateKey, ALGORITHM));
  const response = await fetchWithRetry(TOKEN_URL, {
    method: HTTP_METHOD.post,
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  }, { retries: FETCH_DEFAULTS.retries });
  const token = await jsonOf<{ access_token: string; expires_in: number }>(response);
  accessTokens.set(clientEmail, { value: token.access_token, expiresAt: Date.now() + token.expires_in * 1000 - TOKEN_MARGIN_MS });
  return token.access_token;
};

/** Identity Toolkit の URL を返す。Emulator は、同じパスを自分の下に持つ */
export const identityToolkitUrl = (target: FirebaseTarget) =>
  target.kind === 'emulator' ? `http://${target.host}/identitytoolkit.googleapis.com` : IDENTITY_TOOLKIT;

/** 管理者として Identity Toolkit を呼ぶ。同じ内容を送り直しても困らないので、やり直す */
export const callAdmin = async <T>(target: FirebaseTarget, path: string, body: object) => {
  const token = target.kind === 'emulator' ? EMULATOR_ADMIN_TOKEN : await accessToken(target);
  const response = await fetchWithRetry(`${identityToolkitUrl(target)}/v1/projects/${target.projectId}${path}`, {
    method: HTTP_METHOD.post,
    headers: { 'authorization': `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }, { retries: FETCH_DEFAULTS.retries });
  return jsonOf<T>(response);
};

/** 公開鍵の証明書の一覧から、トークンを署名した鍵を返す。一覧は、応答が指す期限まで覚える */
export const publicKeyFrom = (url: string) => async ({ kid }: JWTHeaderParameters) => {
  let cached = certificates.get(url);
  if (!cached || cached.expiresAt <= Date.now()) {
    const response = await fetchWithRetry(url);
    const maxAge = Number(/max-age=(\d+)/.exec(response.headers.get('cache-control') ?? '')?.[1] ?? 0);
    cached = { value: await jsonOf<Record<string, string>>(response), expiresAt: Date.now() + maxAge * 1000 };
    certificates.set(url, cached);
  }
  const certificate = kid ? cached.value[kid] : undefined;
  if (!certificate) throw new errors.JWKSNoMatchingKey();
  return importX509(certificate, ALGORITHM);
};
