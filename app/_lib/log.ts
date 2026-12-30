/** ログに出す出来事の名前。Cloud Logging で `jsonPayload.event` を指定して探せる */
export const LOG_EVENT = {
  requestReceived: 'request.received',
  requestRestricted: 'request.restricted',
  routeHandled: 'route.handled',
  basicAuthFailed: 'basic-auth.failed',
  serverError: 'server.error',
  authVerified: 'auth.verified',
  authRejected: 'auth.rejected',
  authCheckFailed: 'auth.check-failed',
  csrfRejected: 'csrf.rejected',
  cspViolation: 'csp.violation',
  cspReportRejected: 'csp.report-rejected',
  signedIn: 'session.signed-in',
  signInFailed: 'session.sign-in-failed',
  signedOut: 'session.signed-out',
  signedUp: 'user.signed-up',
  signUpRejected: 'user.sign-up-rejected',
  accountUpdated: 'user.account-updated',
  inputRejected: 'input.rejected',
  notFound: 'resource.not-found',
} as const;

/** 本文・Cookie・トークン・パスワードなど、漏れたら困る値は渡さない */
export type LogEntry = { event: typeof LOG_EVENT[keyof typeof LOG_EVENT] | (string & {}) } & Record<string, string | number | undefined>;

/**
 * JSON で1行出すと、Cloud Logging がそのまま構造化して取り込む。
 * ERROR は障害になりうるもの、WARNING は障害ではないが注意すべきもの、INFO は利用者の操作をたどるためのもの
 */
const log = (severity: string, method: 'debug' | 'info' | 'warn' | 'error') => (entry: LogEntry) => {
  console[method](JSON.stringify({ severity, ...entry }));
};

export const debug = log('DEBUG', 'debug');
export const info = log('INFO', 'info');
export const warn = log('WARNING', 'warn');
export const error = log('ERROR', 'error');
export const critical = log('CRITICAL', 'error');

/** traced が返す、1 回のリクエストの出来事を出す口。呼ぶ側が作って、サービスに渡す */
export type TracedLog = ReturnType<typeof traced>;

/** 1 回のリクエストの一連の出来事をたどれるよう、同じ trace ID と共通の項目を付けて出す */
export const traced = (traceId: string | undefined, common: Record<string, string | undefined> = {}) => ({
  /** 利用者の操作をたどるログを出す */
  info: (entry: LogEntry) => info({ traceId, ...common, ...entry }),
  /** 注意すべき出来事のログを出す */
  warn: (entry: LogEntry) => warn({ traceId, ...common, ...entry }),
  /** 障害になりうる出来事のログを出す */
  error: (entry: LogEntry) => error({ traceId, ...common, ...entry }),
});
