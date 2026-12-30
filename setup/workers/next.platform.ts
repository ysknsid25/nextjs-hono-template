import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

/** next dev でも、Cloudflare のバインディングを使えるようにする */
if (process.env.NODE_ENV === 'development') void initOpenNextCloudflareForDev();

/** 動かす先ごとの Next.js の設定。ビルドのときにブラウザへ埋め込む環境変数を返す */
export const platformEnv: Record<string, string> = {};
