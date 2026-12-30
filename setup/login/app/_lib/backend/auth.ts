import { getCookie } from 'hono/cookie';
import { createFactory, createMiddleware } from 'hono/factory';
import { alchemist } from '@/alchemy';
import { SESSION_COOKIE, verifySessionCookie } from '../auth';
import type { AuthContext } from '../auth/guard';
import { HTTP_STATUS } from '../http';
import { LOG_EVENT, traced } from '../log';
import { TRACE_ID_HEADER } from '../trace';

export const requireAuth = createMiddleware<{ Variables: AuthContext }>(async (c, next) => {
  const credential = { session: getCookie(c, SESSION_COOKIE) };
  const uid = await verifySessionCookie(credential.session);
  const log = traced(c.req.header(TRACE_ID_HEADER));
  if (!uid) {
    log.warn({ event: LOG_EVENT.authRejected, path: c.req.path });
    return c.body(null, HTTP_STATUS.unauthorized);
  }
  log.info({ event: LOG_EVENT.authVerified, uid, path: c.req.path });
  c.set('uid', alchemist.transmute.uid(uid));
  c.set('credential', credential);
  await next();
});

/** requireAuth より後のルートの handler を作る。チェーンの型は defineHandler の中まで届かないので、ここで付ける。前のルートには使わない */
export const { defineHandler: defineAuthedHandler } = createFactory<{ Variables: AuthContext }>();
