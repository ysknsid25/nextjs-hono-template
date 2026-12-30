/** next.config.ts から読むので、ほかのモジュールには頼らない */

/** CSP の違反の報告先の名前と、その受け口。受け口は app/_lib/backend にある */
const REPORT_GROUP = 'csp';
const REPORT_PATH = '/csp';

/** ほかのサイトの iframe に入れさせない（透明に重ねて、削除などのボタンを押させる攻撃を防ぐ） */
const FRAME_POLICY = 'frame-ancestors \'none\'';

type Options = {
  development: boolean;
  /** ログインに使う Firebase のドメイン。ログインの途中で iframe を読み込む */
  authDomain?: string;
};

/**
 * 読み込んでよい先。まずは Report-Only で何も止めずに違反を集め、直してから止めるように切り替える。
 * - script の 'unsafe-inline'：Next.js がページに埋め込むスクリプトのため（nonce を使うと、静的なページが作れなくなる）
 */
const contentPolicy = ({ development, authDomain }: Options) => {
  const directives: Record<string, (string | false | undefined)[]> = {
    'default-src': ['\'self\''],
    'script-src': ['\'self\'', '\'unsafe-inline\'', development && '\'unsafe-eval\'', 'https://apis.google.com'],
    'style-src': ['\'self\'', '\'unsafe-inline\''],
    'img-src': ['\'self\'', 'data:', 'blob:'],
    'font-src': ['\'self\''],
    'connect-src': ['\'self\'', 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com', development && 'http://127.0.0.1:9099', development && 'ws:'],
    'frame-src': ['\'self\'', authDomain && `https://${authDomain}`, development && 'http://127.0.0.1:9099'],
    'object-src': ['\'none\''],
    'base-uri': ['\'self\''],
    'form-action': ['\'self\''],
  };
  const policy = Object.entries(directives).map(([name, sources]) => [name, ...sources.filter(Boolean)].join(' '));
  return [...policy, `report-to ${REPORT_GROUP}`].join('; ');
};

/** すべてのページに付ける、読み込みと埋め込みの制限 */
export const securityHeaders = (options: Options) => [
  { key: 'Content-Security-Policy', value: FRAME_POLICY },
  { key: 'Reporting-Endpoints', value: `${REPORT_GROUP}="${REPORT_PATH}"` },
  { key: 'Content-Security-Policy-Report-Only', value: contentPolicy(options) },
];
