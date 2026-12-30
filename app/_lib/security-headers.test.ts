import { describe, expect, it } from 'vitest';
import { securityHeaders } from './security-headers';

/** ヘッダーの名前から値を引く */
const headersOf = (options: Parameters<typeof securityHeaders>[0]) => Object.fromEntries(securityHeaders(options).map(({ key, value }) => [key, value]));
const production = headersOf({ development: false, authDomain: 'example.firebaseapp.com' });
const policy = production['Content-Security-Policy-Report-Only']!;

describe('securityHeaders', () => {
  it('違反の報告先を csp という名前で定義し、方針から report-to で指す', () => {
    expect(production['Reporting-Endpoints']).toBe('csp="/csp"');
    expect(policy).toContain('report-to csp');
  });

  it('最初は何も止めない（Report-Only）。止めるのは、ほかのサイトの iframe に入れることだけ', () => {
    expect(production['Content-Security-Policy']).toBe('frame-ancestors \'none\'');
    expect(policy).not.toContain('frame-ancestors');
  });

  it('自分のサイトを基本に、使っている外部だけを足す', () => {
    expect(policy).toContain('default-src \'self\'');
    expect(policy).toContain('object-src \'none\'');
    expect(policy).toContain('https://identitytoolkit.googleapis.com');
    expect(policy).toContain('https://example.firebaseapp.com');
  });

  it('本番では eval も、開発用の接続先も許さない', () => {
    expect(policy).not.toContain('unsafe-eval');
    expect(policy).not.toContain('127.0.0.1');
    const development = headersOf({ development: true })['Content-Security-Policy-Report-Only']!;
    expect(development).toContain('unsafe-eval');
    expect(development).toContain('http://127.0.0.1:9099');
  });
});
