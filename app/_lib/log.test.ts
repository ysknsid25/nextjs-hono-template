import { afterEach, describe, expect, it, vi } from 'vitest';
import { critical, debug, error, info, traced, warn } from './log';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('log', () => {
  it.each([
    [debug, 'debug', 'DEBUG'],
    [info, 'info', 'INFO'],
    [warn, 'warn', 'WARNING'],
    [error, 'error', 'ERROR'],
    [critical, 'error', 'CRITICAL'],
  ] as const)('重さに合った console のメソッドで、JSON を1行出す（%#）', (write, method, severity) => {
    const spy = vi.spyOn(console, method).mockImplementation(() => {});
    write({ event: 'something', reason: 'because' });
    expect(spy).toHaveBeenCalledExactlyOnceWith(JSON.stringify({ severity, event: 'something', reason: 'because' }));
  });
});

describe('traced', () => {
  it('どの重さのログにも、同じ trace ID を付ける', () => {
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {});
    traced('trace-1').info({ event: 'something', uid: 'alice' });
    expect(spy).toHaveBeenCalledExactlyOnceWith(JSON.stringify({ severity: 'INFO', traceId: 'trace-1', event: 'something', uid: 'alice' }));
  });
});
