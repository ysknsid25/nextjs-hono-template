import { LOG_EVENT, traced } from './log';
import { TRACE_ID_HEADER } from './trace';

type ErrorRequest = { path: string; method: string; headers: Record<string, string | string[] | undefined> };
type ErrorContext = { routePath: string; routeType: string };

/** サーバーで起きた例外を記録する。クエリには秘密の値が入りうるので、パスだけを出す */
export const logRequestError = (thrown: unknown, request: ErrorRequest, { routePath, routeType }: ErrorContext) => {
  const traceId = request.headers[TRACE_ID_HEADER];
  const failure = thrown instanceof Error ? thrown : new Error(String(thrown));
  traced(typeof traceId === 'string' ? traceId : undefined).error({
    event: LOG_EVENT.serverError,
    method: request.method,
    path: request.path.split('?')[0],
    routePath,
    routeType,
    errorName: failure.name,
    errorMessage: failure.message,
    /** Cloud の Error Reporting が読む名前 */
    stack_trace: failure.stack,
  });
};
