import { backoffDelay, RETRY_DEFAULTS, type RetryOptions, sleep } from './retry';

export const HTTP_METHOD = {
  get: 'GET',
  head: 'HEAD',
  post: 'POST',
  put: 'PUT',
  delete: 'DELETE',
  options: 'OPTIONS',
  trace: 'TRACE',
} as const;

export const HTTP_STATUS = {
  ok: 200,
  noContent: 204,
  temporaryRedirect: 307,
  badRequest: 400,
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
  requestTimeout: 408,
  payloadTooLarge: 413,
  unsupportedMediaType: 415,
  tooManyRequests: 429,
  internalServerError: 500,
  badGateway: 502,
  serviceUnavailable: 503,
  gatewayTimeout: 504,
} as const;

/** 呼び出しごとに変えられる、やり直しと打ち切りの値 */
export type FetchOptions = RetryOptions & {
  /** 1 回の送信を打ち切るまでの時間。本文を読み終えるまでを含む */
  timeoutMs?: number;
};

export const FETCH_DEFAULTS: Required<FetchOptions> = { ...RETRY_DEFAULTS, timeoutMs: 10_000 };

/** 何度送っても結果が変わらないメソッド（RFC 9110 9.2.2）。ほかは、回数を指定されない限りやり直さない */
const IDEMPOTENT_METHODS: ReadonlySet<string> = new Set([HTTP_METHOD.get, HTTP_METHOD.head, HTTP_METHOD.put, HTTP_METHOD.delete, HTTP_METHOD.options, HTTP_METHOD.trace]);

/** 時間をおけば成功しうる応答 */
const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([
  HTTP_STATUS.requestTimeout,
  HTTP_STATUS.tooManyRequests,
  HTTP_STATUS.internalServerError,
  HTTP_STATUS.badGateway,
  HTTP_STATUS.serviceUnavailable,
  HTTP_STATUS.gatewayTimeout,
]);

/**
 * アプリの fetch は、すべてここを通す（Linter で強制する）。fetch と同じく、失敗の応答も返すので、使う側で ok を確かめる。
 * 通信の失敗と打ち切りは、やり直しを使い切ったら例外にする
 */
export const fetchWithRetry = async (url: string | URL, init: RequestInit = {}, options: FetchOptions = {}): Promise<Response> => {
  const idempotent = IDEMPOTENT_METHODS.has((init.method ?? HTTP_METHOD.get).toUpperCase());
  const {
    retries = idempotent ? FETCH_DEFAULTS.retries : 0,
    baseDelayMs = FETCH_DEFAULTS.baseDelayMs,
    maxDelayMs = FETCH_DEFAULTS.maxDelayMs,
    timeoutMs = FETCH_DEFAULTS.timeoutMs,
  } = options;

  for (let retry = 0; ; retry++) {
    const timeout = AbortSignal.timeout(timeoutMs);
    const last = retry >= retries;
    try {
      const response = await fetch(url, { ...init, signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout });
      if (last || !RETRYABLE_STATUSES.has(response.status)) return response;
      await response.body?.cancel();
    }
    catch (error) {
      if (last || init.signal?.aborted) throw error;
    }
    await sleep(backoffDelay(retry, { baseDelayMs, maxDelayMs }), init.signal);
  }
};
