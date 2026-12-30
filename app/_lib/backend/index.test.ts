import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CSP_REPORT_CONTENT_TYPE, CSP_REPORT_LIMIT, summarizeCspReports } from '../csp-report';
import { HTTP_METHOD, HTTP_STATUS } from '../http';
import { LOG_EVENT } from '../log';
import { PATHS } from '../paths';
import { app, handler, staticHandler } from '.';

const ORIGIN = 'http://localhost:3000';

/** 例外を再現するときだけ差し替えられるように、元の実装を包む */
vi.mock('../csp-report', async (importOriginal) => {
  const original = await importOriginal<typeof import('../csp-report')>();
  return { ...original, summarizeCspReports: vi.fn(original.summarizeCspReports) };
});

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('backend', () => {
  it('health は、handler と staticHandler のどちらからも返る', async () => {
    for (const handle of [handler, staticHandler]) {
      const response = await handle(new Request(`${ORIGIN}${PATHS.health}`));
      expect(await response.json()).toEqual({ ok: true });
    }
  });

  it('例外は ERROR に出し、理由を返さずに 500 にする', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(summarizeCspReports).mockImplementationOnce(() => {
      throw new Error('secret');
    });
    const response = await app.request(PATHS.cspReport, { method: HTTP_METHOD.post, headers: { 'content-type': CSP_REPORT_CONTENT_TYPE }, body: '[]' });
    expect(response.status).toBe(HTTP_STATUS.internalServerError);
    expect(await response.text()).toBe('');
    expect(log).toHaveBeenCalled();
  });
});

describe('CSP の報告の受け口', () => {
  const violation = { type: 'csp-violation', body: { effectiveDirective: 'script-src', documentURL: `${ORIGIN}/`, blockedURL: 'inline' } };
  /** 報告を送る */
  const report = (body: string, contentType: string = CSP_REPORT_CONTENT_TYPE) =>
    app.request(PATHS.cspReport, { method: HTTP_METHOD.post, headers: { 'content-type': contentType }, body });

  it('Origin がなくても受け付けて、違反を WARNING に出す', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await report(JSON.stringify([violation]))).status).toBe(HTTP_STATUS.noContent);
    expect(String(log.mock.calls[0]?.[0])).toContain(LOG_EVENT.cspViolation);
  });

  it.each([
    ['形式が違う', JSON.stringify([violation]), 'text/plain', HTTP_STATUS.unsupportedMediaType],
    ['JSON でない', '{', CSP_REPORT_CONTENT_TYPE, HTTP_STATUS.badRequest],
    ['大きすぎる', 'x'.repeat(CSP_REPORT_LIMIT.bodyBytes + 1), CSP_REPORT_CONTENT_TYPE, HTTP_STATUS.payloadTooLarge],
  ])('%s報告は断って記録する', async (_, body, contentType, status) => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect((await report(body, contentType)).status).toBe(status);
    expect(String(log.mock.calls[0]?.[0])).toContain(LOG_EVENT.cspReportRejected);
  });
});
