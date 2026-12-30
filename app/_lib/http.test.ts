import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FETCH_DEFAULTS, fetchWithRetry, HTTP_METHOD, HTTP_STATUS } from './http';

const URL_UNDER_TEST = 'https://example.com/resource';
const ATTEMPTS = FETCH_DEFAULTS.retries + 1;

/** 指定の状態の応答を作る */
const respond = (status: number) => new Response(null, { status });
/** fetch を差し替える */
const stubFetch = (implementation: (url: string | URL, init: RequestInit) => Promise<Response>) => {
  const fetchMock = vi.fn(implementation);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};
/** 打ち切られるまで応答しない */
const hang = (_: string | URL, init: RequestInit) => new Promise<Response>((_resolve, reject) => {
  init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
});
/** 待ち時間をすべて進めてから、結果を受け取る */
const settle = async <T>(promise: Promise<T>) => {
  const result = promise.then(value => ({ value }), (error: unknown) => ({ error }));
  await vi.runAllTimersAsync();
  return result as Promise<{ value?: T; error?: unknown }>;
};

beforeEach(() => {
  vi.useFakeTimers();
  /** AbortSignal.timeout は偽の時計で進まないので、setTimeout で作り直す */
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(new DOMException('timeout', 'TimeoutError')), ms);
    return controller.signal;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('fetchWithRetry', () => {
  it('成功すれば、1 回で返す', async () => {
    const fetchMock = stubFetch(async () => respond(200));
    expect((await settle(fetchWithRetry(URL_UNDER_TEST))).value?.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    HTTP_STATUS.requestTimeout,
    HTTP_STATUS.tooManyRequests,
    HTTP_STATUS.internalServerError,
    HTTP_STATUS.badGateway,
    HTTP_STATUS.serviceUnavailable,
    HTTP_STATUS.gatewayTimeout,
  ])('%i は一時的な失敗なのでやり直し、使い切ったら最後の応答を返す', async (status) => {
    const fetchMock = stubFetch(async () => respond(status));
    expect((await settle(fetchWithRetry(URL_UNDER_TEST))).value?.status).toBe(status);
    expect(fetchMock).toHaveBeenCalledTimes(ATTEMPTS);
  });

  it.each([HTTP_STATUS.badRequest, HTTP_STATUS.unauthorized, HTTP_STATUS.notFound])('%i はやり直さない', async (status) => {
    const fetchMock = stubFetch(async () => respond(status));
    await settle(fetchWithRetry(URL_UNDER_TEST));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('通信の失敗はやり直し、途中で成功すれば返す', async () => {
    const fetchMock = stubFetch(async () => respond(200));
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect((await settle(fetchWithRetry(URL_UNDER_TEST))).value?.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('時間内に応答がなければ打ち切ってやり直し、使い切ったら例外にする', async () => {
    const fetchMock = stubFetch(hang);
    const { error } = await settle(fetchWithRetry(URL_UNDER_TEST));
    expect((error as DOMException).name).toBe('TimeoutError');
    expect(fetchMock).toHaveBeenCalledTimes(ATTEMPTS);
    expect(AbortSignal.timeout).toHaveBeenCalledWith(FETCH_DEFAULTS.timeoutMs);
  });

  it('回数・待ち時間・打ち切りは、呼び出しごとに変えられる', async () => {
    const fetchMock = stubFetch(hang);
    await settle(fetchWithRetry(URL_UNDER_TEST, {}, { retries: 1, timeoutMs: 50 }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(AbortSignal.timeout).toHaveBeenCalledWith(50);
  });

  it('何度送っても同じ結果とは限らない POST は、既定ではやり直さない', async () => {
    const fetchMock = stubFetch(async () => respond(HTTP_STATUS.serviceUnavailable));
    await settle(fetchWithRetry(URL_UNDER_TEST, { method: HTTP_METHOD.post }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('POST でも、回数を指定すればやり直す', async () => {
    const fetchMock = stubFetch(async () => respond(HTTP_STATUS.serviceUnavailable));
    await settle(fetchWithRetry(URL_UNDER_TEST, { method: HTTP_METHOD.post }, { retries: 1 }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('呼び出し元が取りやめたら、やり直さない', async () => {
    const fetchMock = stubFetch(hang);
    const controller = new AbortController();
    const result = settle(fetchWithRetry(URL_UNDER_TEST, { signal: controller.signal }));
    controller.abort(new DOMException('cancelled', 'AbortError'));
    expect(((await result).error as DOMException).name).toBe('AbortError');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('待っている間に取りやめたら、次を送らない', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const fetchMock = stubFetch(async () => respond(HTTP_STATUS.serviceUnavailable));
    const controller = new AbortController();
    const result = fetchWithRetry(URL_UNDER_TEST, { signal: controller.signal }).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(0);
    controller.abort(new DOMException('cancelled', 'AbortError'));
    expect(((await result) as DOMException).name).toBe('AbortError');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
