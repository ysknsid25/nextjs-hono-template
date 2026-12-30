import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backoffDelay, RETRY_DEFAULTS, retryOnFailure, sleep } from './retry';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('backoffDelay（Full Jitter）', () => {
  const options = { baseDelayMs: 100, maxDelayMs: 1000 };

  it.each([[0, 100], [1, 200], [2, 400], [10, 1000], [2000, 1000]])('%i 回目の待ちは、0 から %i ms の間で選ぶ', (retry, ceiling) => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(backoffDelay(retry, options)).toBe(0);
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(backoffDelay(retry, options)).toBe(ceiling / 2);
  });
});

describe('sleep', () => {
  const WAIT_MS = 1000;

  it('指定の時間がたつまで待つ', async () => {
    const done = vi.fn();
    void sleep(WAIT_MS).then(done);
    await vi.advanceTimersByTimeAsync(WAIT_MS - 1);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalled();
  });

  it('待つ前に取りやめられていたら、待たずに例外にする', async () => {
    const reason = new Error('aborted');
    await expect(sleep(WAIT_MS, AbortSignal.abort(reason))).rejects.toBe(reason);
  });

  it('待っている間に取りやめられたら、すぐに例外にする', async () => {
    const controller = new AbortController();
    const reason = new Error('aborted');
    const waiting = sleep(WAIT_MS, controller.signal);
    controller.abort(reason);
    await expect(waiting).rejects.toBe(reason);
  });
});

describe('retryOnFailure', () => {
  /** 待ち時間をすべて進めてから、結果を受け取る */
  const settle = async <T>(promise: Promise<T>) => {
    const result = promise.then(value => ({ value }), (error: unknown) => ({ error }));
    await vi.runAllTimersAsync();
    return result as Promise<{ value?: T; error?: unknown }>;
  };
  /** 指定の回数だけ失敗してから、成功する処理 */
  const failing = (times: number) => {
    let calls = 0;
    return vi.fn(async () => {
      if (calls++ < times) throw new Error(`failure ${calls}`);
      return 'done';
    });
  };

  it('成功すれば、1 回で返す', async () => {
    const work = failing(0);
    expect((await settle(retryOnFailure(work))).value).toBe('done');
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('失敗の種類を問わず、成功するまでやり直す', async () => {
    const work = failing(RETRY_DEFAULTS.retries);
    expect((await settle(retryOnFailure(work))).value).toBe('done');
    expect(work).toHaveBeenCalledTimes(RETRY_DEFAULTS.retries + 1);
  });

  it('やり直しを使い切ったら、最後の例外を投げる', async () => {
    const work = failing(Infinity);
    expect((await settle(retryOnFailure(work))).error).toEqual(new Error(`failure ${RETRY_DEFAULTS.retries + 1}`));
    expect(work).toHaveBeenCalledTimes(RETRY_DEFAULTS.retries + 1);
  });

  it('回数は、呼び出しの引数で変えられる', async () => {
    const work = failing(Infinity);
    await settle(retryOnFailure(work, { retries: 0 }));
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('やり直しの前に、Full Jitter の時間だけ待つ', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const work = failing(1);
    const done = vi.fn();
    void retryOnFailure(work, { baseDelayMs: 100 }).then(done);
    await vi.advanceTimersByTimeAsync(49);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalled();
  });
});
