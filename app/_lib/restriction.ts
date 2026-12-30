import { createHash, timingSafeEqual } from 'node:crypto';
import { type NextRequest, NextResponse } from 'next/server';
import { HTTP_STATUS } from './http';
import { LOG_EVENT, traced } from './log';
import { logRequestError } from './request-error';
import { REQUEST_PATH_HEADER, TRACE_ID_HEADER } from './trace';

/** 制限のための環境変数。手順は README.md の「公開の制限」 */
type RestrictionEnv = {
  /** 「ID:パスワード」。あるあいだは、すべてのページに Basic 認証を求める */
  BASIC_AUTH_CREDENTIALS?: string;
  /** 制限するパス（カンマ区切り）。そのパスと、その下のパスをすべて移動先へ移す。/ にすると、移動先のほかはすべて移す */
  RESTRICTED_PATHS?: string;
  /** 制限したパスを開いたときの移動先（1 つだけ） */
  RESTRICTION_REDIRECT_TO?: string;
};

export type Restriction = { paths: string[]; redirectTo: string };

export const BASIC_AUTH_SCHEME = 'Basic';
const BASIC_AUTH_CHALLENGE = `${BASIC_AUTH_SCHEME} realm="Restricted", charset="UTF-8"`;
const PATH_SEPARATOR = ',';
const ROOT = '/';
/** このサイトの中のパス。// で始まるとほかのサイトへ移ってしまうので受け付けない */
const SITE_PATH = /^\/(?!\/)/;

/** 設定を読む。どちらかがなければ制限しない。誤った値は、黙って制限を外さずに例外にする */
export const readRestriction = (env: RestrictionEnv): Restriction | null => {
  const { RESTRICTED_PATHS: paths, RESTRICTION_REDIRECT_TO: redirectTo } = env;
  if (!paths || !redirectTo) return null;
  const restricted = paths.split(PATH_SEPARATOR).map(path => path.trim()).filter(Boolean);
  if (![...restricted, redirectTo].every(path => SITE_PATH.test(path))) throw new Error('制限の設定が正しくありません');
  return { paths: restricted, redirectTo };
};

/** そのパス、またはその下のパスか */
const isUnder = (pathname: string, path: string) =>
  path === ROOT || pathname === path || pathname.startsWith(path.endsWith(ROOT) ? path : `${path}${ROOT}`);

/** 制限したパスなら移動先を返す。移動先そのものは移さない（同じところを回り続けないため） */
export const restrictedRedirect = (pathname: string, restriction: Restriction | null) => {
  if (!restriction || pathname === restriction.redirectTo) return null;
  return restriction.paths.some(path => isUnder(pathname, path)) ? restriction.redirectTo : null;
};

/** 長さの違いからも推測されないよう、同じ長さのハッシュにしてから一定の時間で比べる */
const digest = (value: string) => createHash('sha256').update(value).digest();

/** Authorization ヘッダーの ID とパスワードが、設定と一致するか */
export const isBasicAuthorized = (header: string | null, credentials: string) => {
  const [scheme, encoded] = header?.split(' ') ?? [];
  if (scheme !== BASIC_AUTH_SCHEME || !encoded) return false;
  return timingSafeEqual(digest(Buffer.from(encoded, 'base64').toString()), digest(credentials));
};

/** 制限に使う環境変数だけを読む */
const restrictionEnv = (): RestrictionEnv => ({
  BASIC_AUTH_CREDENTIALS: process.env.BASIC_AUTH_CREDENTIALS,
  RESTRICTED_PATHS: process.env.RESTRICTED_PATHS,
  RESTRICTION_REDIRECT_TO: process.env.RESTRICTION_REDIRECT_TO,
});

/** proxy.ts から呼ぶ。リクエストごとに trace ID を付け、Basic 認証を確かめてから、制限したパスを移動先へ移す */
export const guardRequest = (request: NextRequest, env: RestrictionEnv = restrictionEnv()) => {
  /** 利用者が送ってきた値は使わず、毎回作り直す */
  const traceId = crypto.randomUUID();
  const log = traced(traceId);
  const { method } = request;
  const { pathname: path } = request.nextUrl;
  log.info({ event: LOG_EVENT.requestReceived, method, path });

  const credentials = env.BASIC_AUTH_CREDENTIALS;
  const authorization = request.headers.get('authorization');
  if (credentials && !isBasicAuthorized(authorization, credentials)) {
    /** ヘッダーがないのは、ブラウザが問い合わせる前の最初のリクエスト。間違いがあるときだけ注意する */
    if (authorization) log.warn({ event: LOG_EVENT.basicAuthFailed, path });
    return new NextResponse(null, { status: HTTP_STATUS.unauthorized, headers: { 'WWW-Authenticate': BASIC_AUTH_CHALLENGE } });
  }

  let restriction: Restriction | null;
  try {
    restriction = readRestriction(env);
  }
  catch (error) {
    logRequestError(error, { path, method, headers: { [TRACE_ID_HEADER]: traceId } }, { routePath: path, routeType: 'proxy' });
    throw error;
  }
  const redirectTo = restrictedRedirect(path, restriction);
  if (redirectTo) {
    log.info({ event: LOG_EVENT.requestRestricted, path, redirectTo });
    return NextResponse.redirect(new URL(redirectTo, request.url));
  }

  const headers = new Headers(request.headers);
  headers.set(TRACE_ID_HEADER, traceId);
  headers.set(REQUEST_PATH_HEADER, path);
  return NextResponse.next({ request: { headers } });
};
