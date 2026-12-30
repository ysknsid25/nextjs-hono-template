import { createMiddleware } from 'hono/factory';
import { HTTP_METHOD, HTTP_STATUS } from '../http';
import { LOG_EVENT, traced } from '../log';
import { SITE_URL } from '../site';
import { TRACE_ID_HEADER } from '../trace';

const READ_METHODS: readonly string[] = [HTTP_METHOD.get, HTTP_METHOD.head];
const SAME_ORIGIN = 'same-origin';

/** GET・HEAD 以外は、自分のオリジンからの送信だけを通す。Origin は必須、Sec-Fetch-Site はあれば確かめる（docs/ADR/0001 の「CSRF 対策」） */
export const csrf = createMiddleware(async (c, next) => {
  if (READ_METHODS.includes(c.req.method)) return next();
  const origin = c.req.header('origin');
  const site = c.req.header('sec-fetch-site');
  if (origin !== SITE_URL.origin || (site !== undefined && site !== SAME_ORIGIN)) {
    traced(c.req.header(TRACE_ID_HEADER)).warn({ event: LOG_EVENT.csrfRejected, method: c.req.method, path: c.req.path, origin, site });
    return c.body(null, HTTP_STATUS.forbidden);
  }
  return next();
});
