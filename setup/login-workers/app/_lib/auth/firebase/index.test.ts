import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { importPKCS8, SignJWT } from 'jose';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { HTTP_STATUS } from '../../http';
import { LOG_EVENT } from '../../log';
import { firebaseAuth } from '.';

/** 本番の経路（署名の検証）を確かめる。鍵と証明書は、テストのたびに作る */
const directory = mkdtempSync(path.join(tmpdir(), 'auth-'));
let privateKey = '';
let certificate = '';

beforeAll(() => {
  const [key, cert] = ['key.pem', 'cert.pem'].map(name => path.join(directory, name)) as [string, string];
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=test', '-keyout', key, '-out', cert], { stdio: 'ignore' });
  privateKey = readFileSync(key, 'utf8');
  certificate = readFileSync(cert, 'utf8');
});

afterAll(() => rmSync(directory, { recursive: true }));

let account: object | undefined;
/** 呼ばれた URL */
let requested: string[] = [];

beforeEach(() => {
  account = { validSince: '0' };
  requested = [];
  vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST', undefined);
  vi.stubEnv('FIREBASE_SERVICE_ACCOUNT', JSON.stringify({ project_id: 'template-app', client_email: 'a@example.com', private_key: privateKey }));
  vi.stubGlobal('fetch', vi.fn(async (input: string | URL) => {
    const url = String(input);
    requested.push(url);
    if (url.includes('oauth2')) return Response.json({ access_token: 'access', expires_in: 3600 });
    if (url.includes('accounts:lookup')) return Response.json({ users: account ? [account] : [] });
    if (url.includes('createSessionCookie')) return Response.json({ sessionCookie: 'cookie' });
    if (url.includes('accounts:update')) return Response.json({});
    return Response.json({ test: certificate }, { headers: { 'cache-control': 'public, max-age=60' } });
  }));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** テストで使う。本番と同じ形のセッションを署名する */
const sign = async ({ audience = 'template-app', kid = 'test' } = {}) =>
  new SignJWT({ auth_time: Math.floor(Date.now() / 1000) })
    .setProtectedHeader({ alg: 'RS256', kid })
    .setIssuer('https://session.firebase.google.com/template-app')
    .setAudience(audience)
    .setSubject('alice')
    .setExpirationTime('1h')
    .sign(await importPKCS8(privateKey, 'RS256'));

describe('firebaseAuth（本番の経路）', () => {
  it('署名の正しいセッションから uid が分かる', async () => {
    expect(await firebaseAuth.verifySession(await sign())).toBe('alice');
  });

  it.each([
    ['ほかのプロジェクト宛て', { audience: 'other' }],
    ['知らない鍵', { kid: 'unknown' }],
  ])('%sのセッションは断る', async (_, options) => {
    expect(await firebaseAuth.verifySession(await sign(options))).toBeNull();
  });

  it.each([
    ['ユーザーがいない', undefined],
    ['ユーザーが無効', { disabled: true }],
    ['失効させた後', { validSince: String(Math.floor(Date.now() / 1000) + 60) }],
  ])('%sときは断る', async (_, found) => {
    account = found;
    expect(await firebaseAuth.verifySession(await sign())).toBeNull();
  });

  it('Google の API の障害は、断ったうえで ERROR に出す', async () => {
    const session = await sign();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: HTTP_STATUS.badRequest })));
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 120_000);
    expect(await firebaseAuth.verifySession(session)).toBeNull();
    expect(String(log.mock.calls[0]?.[0])).toContain(LOG_EVENT.authCheckFailed);
  });

  it('セッションの作成と失効は、API を呼ぶ', async () => {
    expect(await firebaseAuth.createSession('proof')).toBe('cookie');
    await firebaseAuth.revokeSessions('alice');
    expect(requested.some(url => url.includes('accounts:update'))).toBe(true);
  });

  it('テスト用のセッションは、本番では作れない', async () => {
    await expect(firebaseAuth.createSessionForTest('alice')).rejects.toThrow();
  });
});
