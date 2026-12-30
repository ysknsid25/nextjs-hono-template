import { describe, expect, it } from 'vitest';
import { CSP_REPORT_LIMIT, summarizeCspReports } from './csp-report';

/** ブラウザが送る形の、CSP の違反の報告を作る */
const report = (body: Record<string, unknown> = {}) => ({
  age: 10,
  type: 'csp-violation',
  url: 'https://example.com/home?token=secret',
  user_agent: 'Mozilla/5.0',
  body: {
    documentURL: 'https://example.com/stacks/a?token=secret#section',
    blockedURL: 'https://evil.example/x.js?user=alice',
    effectiveDirective: 'script-src-elem',
    disposition: 'report',
    sample: 'const password = "..."',
    ...body,
  },
});

describe('summarizeCspReports', () => {
  it('違反した指定・止めた先・起きたページだけを取り出し、URL のクエリは落とす', () => {
    expect(summarizeCspReports([report()])).toEqual([
      { directive: 'script-src-elem', blocked: 'https://evil.example/x.js', page: 'https://example.com/stacks/a', disposition: 'report' },
    ]);
  });

  it('URL でない止めた先（inline・eval）はそのまま、data: は中身を落とす', () => {
    expect(summarizeCspReports([report({ blockedURL: 'inline' })])[0]?.blocked).toBe('inline');
    expect(summarizeCspReports([report({ blockedURL: 'data:image/png;base64,AAAA' })])[0]?.blocked).toBe('data:');
  });

  it('長い値は切り詰める', () => {
    expect(summarizeCspReports([report({ effectiveDirective: 'x'.repeat(1000) })])[0]?.directive).toHaveLength(CSP_REPORT_LIMIT.valueLength);
  });

  it('CSP の違反でないものと、形の違うものは読み捨てる', () => {
    expect(summarizeCspReports([{ type: 'deprecation', body: {} }, 'text', null, report({ effectiveDirective: undefined })])).toEqual([]);
    expect(summarizeCspReports({ not: 'an array' })).toEqual([]);
  });

  it('1 回に読むのは、決まった件数まで', () => {
    expect(summarizeCspReports(Array.from({ length: CSP_REPORT_LIMIT.count + 5 }, () => report()))).toHaveLength(CSP_REPORT_LIMIT.count);
  });
});
