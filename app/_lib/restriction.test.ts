import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HTTP_STATUS } from './http';
import { LOG_EVENT } from './log';
import { REQUEST_PATH_HEADER, TRACE_ID_HEADER } from './trace';
import { BASIC_AUTH_SCHEME, guardRequest, isBasicAuthorized, readRestriction, restrictedRedirect } from './restriction';

/** Basic 認証の Authorization ヘッダーを作る */
const basic = (credentials: string) => `${BASIC_AUTH_SCHEME} ${btoa(credentials)}`;

describe('readRestriction', () => {
  it('制限するパスは、カンマ区切りで受け取る', () => {
    expect(readRestriction({ RESTRICTED_PATHS: '/login, /signup', RESTRICTION_REDIRECT_TO: '/coming-soon' }))
      .toEqual({ paths: ['/login', '/signup'], redirectTo: '/coming-soon' });
  });

  it('どちらかがなければ、制限しない', () => {
    expect(readRestriction({})).toBeNull();
    expect(readRestriction({ RESTRICTED_PATHS: '/login' })).toBeNull();
    expect(readRestriction({ RESTRICTION_REDIRECT_TO: '/coming-soon' })).toBeNull();
  });

  it.each([
    ['/ で始まらないパス', { RESTRICTED_PATHS: 'login', RESTRICTION_REDIRECT_TO: '/coming-soon' }],
    ['ほかのサイトへの移動先', { RESTRICTED_PATHS: '/login', RESTRICTION_REDIRECT_TO: '//evil.example' }],
    ['URL の移動先', { RESTRICTED_PATHS: '/login', RESTRICTION_REDIRECT_TO: 'https://evil.example' }],
  ])('%sは、設定の誤りとして例外にする（黙って制限を外さない）', (_, env) => {
    expect(() => readRestriction(env)).toThrow();
  });
});

describe('restrictedRedirect', () => {
  const restriction = { paths: ['/login', '/signup'], redirectTo: '/coming-soon' };

  it.each(['/login', '/login/', '/signup', '/signup/extra'])('%s は移動先へ移す', (path) => {
    expect(restrictedRedirect(path, restriction)).toBe('/coming-soon');
  });

  it.each(['/', '/home', '/loginx', '/coming-soon'])('%s は移さない', (path) => {
    expect(restrictedRedirect(path, restriction)).toBeNull();
  });

  it('メンテナンスのように / を制限すると、移動先のほかはすべて移す', () => {
    const maintenance = { paths: ['/'], redirectTo: '/maintenance.html' };
    expect(restrictedRedirect('/', maintenance)).toBe('/maintenance.html');
    expect(restrictedRedirect('/stacks/demo', maintenance)).toBe('/maintenance.html');
    expect(restrictedRedirect('/maintenance.html', maintenance)).toBeNull();
  });

  it('制限がなければ移さない', () => {
    expect(restrictedRedirect('/login', null)).toBeNull();
  });
});

describe('isBasicAuthorized', () => {
  const CREDENTIALS = 'owner:correct horse';

  it('ID とパスワードが一致すれば通す', () => {
    expect(isBasicAuthorized(basic(CREDENTIALS), CREDENTIALS)).toBe(true);
  });

  it.each([
    ['ヘッダーがない', null],
    ['パスワードが違う', basic('owner:wrong')],
    ['ID が違う', basic('other:correct horse')],
    ['Basic でない', `Bearer ${btoa(CREDENTIALS)}`],
    ['中身が壊れている', `${BASIC_AUTH_SCHEME} !!!`],
  ])('%sときは通さない', (_, header) => {
    expect(isBasicAuthorized(header, CREDENTIALS)).toBe(false);
  });
});

describe('guardRequest', () => {
  const ORIGIN = 'https://example.com';
  const CREDENTIALS = 'owner:secret';
  const RESTRICTED = { RESTRICTED_PATHS: '/login,/signup', RESTRICTION_REDIRECT_TO: '/coming-soon' };
  /** リクエストを作る */
  const request = (path: string, authorization?: string) =>
    new NextRequest(`${ORIGIN}${path}`, { headers: authorization ? { authorization } : {} });

  it('制限したパスは、移動先へ移す', () => {
    const response = guardRequest(request('/login'), RESTRICTED);
    expect(response.headers.get('location')).toBe(`${ORIGIN}/coming-soon`);
  });

  it('設定を渡さなければ、環境変数から読む', () => {
    expect(guardRequest(request('/login')).headers.get('x-middleware-next')).toBe('1');
  });

  it('制限していないパスは、そのまま通す', () => {
    const response = guardRequest(request('/home'), RESTRICTED);
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  it('Basic 認証の設定があるあいだは、ID とパスワードなしでは 401 で拒む', () => {
    const response = guardRequest(request('/'), { BASIC_AUTH_CREDENTIALS: CREDENTIALS });
    expect(response.status).toBe(HTTP_STATUS.unauthorized);
    expect(response.headers.get('www-authenticate')).toMatch(/^Basic realm=/);
  });

  it('Basic 認証を通ったあとも、制限は確かめる', () => {
    const env = { ...RESTRICTED, BASIC_AUTH_CREDENTIALS: CREDENTIALS };
    expect(guardRequest(request('/login', basic(CREDENTIALS)), env).headers.get('location')).toBe(`${ORIGIN}/coming-soon`);
    expect(guardRequest(request('/home', basic(CREDENTIALS)), env).status).not.toBe(HTTP_STATUS.unauthorized);
  });
});

describe('guardRequest のログと trace ID', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** console に出た JSON の行を読む */
  const lines = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.map(([line]) => JSON.parse(String(line)));
  /** アプリへ渡すリクエストのヘッダーに載せた trace ID を返す */
  const forwarded = (response: Response) => response.headers.get(`x-middleware-request-${TRACE_ID_HEADER}`);

  it('リクエストごとに新しい trace ID を作り、アプリへ渡して、受け付けたことを INFO に出す', () => {
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const first = guardRequest(new NextRequest('https://example.com/home?token=secret'), {});
    const second = guardRequest(new NextRequest('https://example.com/home'), {});
    expect(forwarded(first)).toBeTruthy();
    expect(forwarded(first)).not.toBe(forwarded(second));
    expect(lines(spy)[0]).toEqual({ severity: 'INFO', traceId: forwarded(first), event: LOG_EVENT.requestReceived, method: 'GET', path: '/home' });
  });

  it('利用者が送った trace ID は使わない', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const response = guardRequest(new NextRequest('https://example.com/', { headers: { [TRACE_ID_HEADER]: 'forged' } }), {});
    expect(forwarded(response)).not.toBe('forged');
  });

  it('アプリのログに付けるパスを渡す。利用者が送ってきた値とクエリは使わない', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const response = guardRequest(new NextRequest('https://example.com/home?token=secret', { headers: { [REQUEST_PATH_HEADER]: '/forged' } }), {});
    expect(response.headers.get(`x-middleware-request-${REQUEST_PATH_HEADER}`)).toBe('/home');
  });

  it('間違った Basic 認証は WARNING にし、ID とパスワードは出さない', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    guardRequest(new NextRequest('https://example.com/', { headers: { authorization: `Basic ${btoa('owner:wrong')}` } }), { BASIC_AUTH_CREDENTIALS: 'owner:secret' });
    expect(lines(spy)[0]).toMatchObject({ severity: 'WARNING', event: LOG_EVENT.basicAuthFailed });
    expect(spy.mock.calls.join()).not.toMatch(/secret|wrong|owner/);
  });

  it('設定が誤っていれば、ERROR に出してから例外にする（proxy の例外は onRequestError に届かないため）', () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => guardRequest(new NextRequest('https://example.com/home'), { RESTRICTED_PATHS: 'login', RESTRICTION_REDIRECT_TO: '/coming-soon' })).toThrow();
    expect(lines(spy)[0]).toMatchObject({ severity: 'ERROR', event: LOG_EVENT.serverError, path: '/home', routeType: 'proxy' });
  });

  it('移動させたときは、移動先を INFO に出す', () => {
    const spy = vi.spyOn(console, 'info').mockImplementation(() => {});
    guardRequest(new NextRequest('https://example.com/login'), { RESTRICTED_PATHS: '/login', RESTRICTION_REDIRECT_TO: '/coming-soon' });
    expect(lines(spy)[1]).toMatchObject({ event: LOG_EVENT.requestRestricted, path: '/login', redirectTo: '/coming-soon' });
  });
});
