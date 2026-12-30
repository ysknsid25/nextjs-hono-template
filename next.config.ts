import type { NextConfig } from 'next';
import { securityHeaders } from './app/_lib/security-headers';
import { platformEnv } from './next.platform';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactCompiler: true,
  env: platformEnv,
  /** 読み込みと埋め込みを制限する（CSP）。違反はブラウザが /csp に報告する */
  headers: async () => [{
    source: '/:path*',
    headers: securityHeaders({
      development: process.env.NODE_ENV === 'development',
      authDomain: platformEnv.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    }),
  }],
};

export default nextConfig;
