/** やり直しの前の待ち方を決める値。やり直す対象が何であっても共通 */
export type BackoffOptions = {
  /** やり直しの前に待つ時間の、上限の最初の値。やり直すたびに倍にする */
  baseDelayMs: number;
  /** 待つ時間の上限は、ここより大きくしない */
  maxDelayMs: number;
};

/**
 * Exponential Backoff with Full Jitter。retry（0 始まり）回目のやり直しの前に待つ時間を、0 から指数で伸ばした上限までの間で選ぶ。
 * 失敗した利用者が、同じ時刻にそろってやり直さないようにする
 */
export const backoffDelay = (retry: number, { baseDelayMs, maxDelayMs }: BackoffOptions) =>
  Math.floor(Math.random() * Math.min(maxDelayMs, baseDelayMs * 2 ** retry));

/** 指定の時間だけ待つ。待っている間に取りやめられたら、すぐに例外にする */
export const sleep = (ms: number, signal?: AbortSignal | null) => new Promise<void>((resolve, reject) => {
  signal?.throwIfAborted();
  /** 待つのをやめて、取りやめの理由で失敗させる */
  const cancel = () => {
    clearTimeout(timer);
    reject(signal!.reason);
  };
  const timer = setTimeout(() => {
    signal?.removeEventListener('abort', cancel);
    resolve();
  }, ms);
  signal?.addEventListener('abort', cancel, { once: true });
});

/** 呼び出しごとに変えられる、やり直しの値 */
export type RetryOptions = Partial<BackoffOptions> & {
  /** 最初の 1 回のほかに、やり直す回数 */
  retries?: number;
};

/** 回数・待ち時間の既定値。呼び出し先の事情で変えるときは、呼び出しの引数で指定する */
export const RETRY_DEFAULTS: Required<RetryOptions> = { retries: 2, baseDelayMs: 100, maxDelayMs: 3000 };

/** 失敗の種類は見分けず、例外になったらすべてやり直す。やり直しを使い切ったら、最後の例外を投げる */
export const retryOnFailure = async <T>(work: () => Promise<T>, options: RetryOptions = {}): Promise<T> => {
  const { retries, baseDelayMs, maxDelayMs } = { ...RETRY_DEFAULTS, ...options };
  for (let retry = 0; ; retry++) {
    try {
      return await work();
    }
    catch (error) {
      if (retry >= retries) throw error;
    }
    await sleep(backoffDelay(retry, { baseDelayMs, maxDelayMs }));
  }
};
