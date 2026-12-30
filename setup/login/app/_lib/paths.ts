/** アプリのパスは、ここで定義して参照する */
export const PATHS = {
  /** ログインしていない人の入口 */
  lp: '/',
  login: '/login',
  loginFailed: '/login?state=failed',
  /** ログインした人の入口 */
  home: '/home',
  /** ブラウザが CSP の違反を報告する受け口 */
  cspReport: '/csp',
  health: '/api/health',
  me: '/api/me',
} as const;
