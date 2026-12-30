import { createMiddleware } from 'hono/factory';
import { LOG_EVENT, traced } from '../log';
import { TRACE_ID_HEADER } from '../trace';

/** Hono に届いたリクエストを、匿名でも拒んだものでも、すべて記録する。ほかの middleware より前に置く */
export const accessLog = createMiddleware(async (c, next) => {
  await next();
  traced(c.req.header(TRACE_ID_HEADER)).info({ event: LOG_EVENT.routeHandled, method: c.req.method, path: c.req.path, status: c.res.status });
});
