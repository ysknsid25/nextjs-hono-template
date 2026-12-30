import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOG_EVENT } from './log';
import { logRequestError } from './request-error';
import { TRACE_ID_HEADER } from './trace';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('logRequestError', () => {
  it('サーバーの例外を、trace ID とスタックトレース付きの ERROR に出し、クエリは出さない', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logRequestError(
      new Error('boom'),
      { path: '/home?token=secret', method: 'GET', headers: { [TRACE_ID_HEADER]: 'trace-1' } },
      { routePath: '/home', routeType: 'render' },
    );
    const line = JSON.parse(String(spy.mock.calls[0]?.[0]));
    expect(line).toMatchObject({ severity: 'ERROR', traceId: 'trace-1', event: LOG_EVENT.serverError, method: 'GET', path: '/home', routePath: '/home', routeType: 'render', errorName: 'Error', errorMessage: 'boom' });
    expect(line.stack_trace).toContain('boom');
    expect(JSON.stringify(line)).not.toContain('secret');
  });

  it('Error でない値が投げられても記録する', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logRequestError('broken', { path: '/', method: 'GET', headers: {} }, { routePath: '/', routeType: 'action' });
    expect(JSON.parse(String(spy.mock.calls[0]?.[0]))).toMatchObject({ errorMessage: 'broken' });
  });
});
