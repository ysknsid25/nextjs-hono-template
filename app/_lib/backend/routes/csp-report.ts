import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { CSP_REPORT_CONTENT_TYPE, CSP_REPORT_LIMIT, summarizeCspReports } from '../../csp-report';
import { HTTP_STATUS } from '../../http';
import { LOG_EVENT, traced } from '../../log';
import { PATHS } from '../../paths';
import { TRACE_ID_HEADER } from '../../trace';

/** CSP の報告を断り、断ったことを記録する */
const rejectCspReport = (c: Context, status: typeof HTTP_STATUS.badRequest | typeof HTTP_STATUS.payloadTooLarge | typeof HTTP_STATUS.unsupportedMediaType) => {
  traced(c.req.header(TRACE_ID_HEADER)).warn({ event: LOG_EVENT.cspReportRejected, status });
  return c.body(null, status);
};

/** CSP の違反の受け口 */
export const cspReportRoutes = new Hono()
  /**
   * ブラウザが CSP の違反を報告する受け口。ブラウザが自分で送るので Origin がないことがあり、CSRF の確認より前に置く。
   * ログインせずにだれでも送れるので、形式と大きさを確かめ、記録するだけにする（保存はしない）
   */
  .post(PATHS.cspReport, bodyLimit({
    maxSize: CSP_REPORT_LIMIT.bodyBytes,
    /** 大きすぎる報告は読まない */
    onError: c => rejectCspReport(c, HTTP_STATUS.payloadTooLarge),
  }), async (c) => {
    if (!c.req.header('content-type')?.startsWith(CSP_REPORT_CONTENT_TYPE)) return rejectCspReport(c, HTTP_STATUS.unsupportedMediaType);
    const payload: unknown = await c.req.json().catch(() => undefined);
    if (payload === undefined) return rejectCspReport(c, HTTP_STATUS.badRequest);
    const log = traced(c.req.header(TRACE_ID_HEADER));
    for (const violation of summarizeCspReports(payload)) log.warn({ event: LOG_EVENT.cspViolation, ...violation });
    return c.body(null, HTTP_STATUS.noContent);
  });
