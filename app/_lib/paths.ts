/** アプリのパスは、ここで定義して参照する */
export const PATHS = {
  home: '/',
  /** ブラウザが CSP の違反を報告する受け口 */
  cspReport: '/csp',
  health: '/api/health',
} as const;
