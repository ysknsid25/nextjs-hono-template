import * as v from 'valibot';

/** ブラウザが Reporting API で送ってくる、CSP の違反の報告の 1 件。調べるのに使う項目だけを持つ */
export const cspViolationReport = v.object({
  type: v.literal('csp-violation'),
  body: v.object({
    effectiveDirective: v.string(),
    documentURL: v.string(),
    blockedURL: v.optional(v.string(), ''),
    disposition: v.optional(v.string(), ''),
  }),
});
