import type { NextRequest } from 'next/server';
import { guardRequest } from './app/_lib/restriction';

/** trace ID の付与と、Basic 認証・パスの制限（公開前の準備中・メンテナンスなど） */
export function proxy(request: NextRequest) {
  return guardRequest(request);
}

export const config = {
  /** ビルドしたファイル・画像の最適化・favicon・メンテナンスの画面は、制限の外に置く */
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico|maintenance\\.html).*)'],
};
