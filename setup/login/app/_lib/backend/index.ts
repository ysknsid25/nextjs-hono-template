import { Hono } from 'hono';
import { HTTP_STATUS } from '../http';
import { logRequestError } from '../request-error';
import { TRACE_ID_HEADER } from '../trace';
import { csrf } from './csrf';
import { accessLog } from './access-log';
import { requireAuth } from './auth';
import { authedRoutes } from './routes/authed';
import { cspReportRoutes } from './routes/csp-report';
import { publicRoutes } from './routes/public';

/** route.ts はすべて、この app に渡すだけにする */
export const app = new Hono()
  .use(accessLog)
  /** ブラウザが自分で送るので Origin がないことがあり、CSRF の確認より前に置く */
  .route('/', cspReportRoutes)
  .use(csrf)
  .route('/', publicRoutes)
  /** ここから下に足したルートは、メソッドを問わずすべてログインを求める（既定で拒否） */
  .use(requireAuth)
  .route('/', authedRoutes);

/** Hono の中の例外は Next.js の onRequestError に届かないので、ここで記録する。理由は応答に出さない */
app.onError((error, c) => {
  logRequestError(error, { path: c.req.path, method: c.req.method, headers: { [TRACE_ID_HEADER]: c.req.header(TRACE_ID_HEADER) } }, { routePath: c.req.path, routeType: 'route' });
  return c.body(null, HTTP_STATUS.internalServerError);
});

/** リクエストを Hono のアプリに渡し、応答を返す */
export const handler = (request: Request) => app.fetch(request);

/**
 * ビルドのときに作る（force-static の）route.ts から呼ぶ。Next.js はリクエストを Proxy で包み、url などのほかは this を Proxy にして元の getter を呼ぶ。
 * Node.js の Request は中身を private のフィールドに持つので、そのままでは method なども読めない。静的に作るページはヘッダーを使わないので、url だけで作り直す
 */
export const staticHandler = (request: Request) => app.fetch(new Request(request.url));
