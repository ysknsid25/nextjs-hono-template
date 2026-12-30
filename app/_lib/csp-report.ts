import { alchemist } from '@/alchemy';

/** だれでも送れる受け口なので、1 回に読む件数と、記録する長さに上限を置く */
export const CSP_REPORT_LIMIT = { count: 5, valueLength: 200, bodyBytes: 16 * 1024 } as const;
export const CSP_REPORT_CONTENT_TYPE = 'application/reports+json';

const HTTP_PROTOCOLS: readonly string[] = ['http:', 'https:'];

/** URL は、クエリとハッシュを落とす（秘密の値が入りうる）。data: などは種類だけ。URL でないもの（inline・eval）はそのまま */
const safeUrl = (value: string) => {
  if (!URL.canParse(value)) return value;
  const { protocol, origin, pathname } = new URL(value);
  return HTTP_PROTOCOLS.includes(protocol) ? `${origin}${pathname}` : protocol;
};

/** 記録する長さにそろえる */
const shorten = (value: string) => value.slice(0, CSP_REPORT_LIMIT.valueLength);

/** 受け取った報告から、記録してよい分だけを取り出す。CSP の違反でないものと、形の違うものは読み捨てる */
export const summarizeCspReports = (payload: unknown) => {
  if (!Array.isArray(payload)) return [];
  return payload.slice(0, CSP_REPORT_LIMIT.count).flatMap((item) => {
    const understood = alchemist.understand.cspViolationReport(item);
    if (!understood.ok) return [];
    const { effectiveDirective, blockedURL, documentURL, disposition } = understood.value.body;
    return [{
      directive: shorten(effectiveDirective),
      blocked: shorten(safeUrl(blockedURL)),
      page: shorten(safeUrl(documentURL)),
      disposition: shorten(disposition),
    }];
  });
};
