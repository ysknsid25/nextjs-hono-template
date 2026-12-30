# デプロイ（Cloudflare Workers）

[OpenNext](https://opennext.js.org/cloudflare) で Next.js のビルドを Workers 向けに変換します。

1. `npx wrangler login`
2. `cp .dev.vars.example .dev.vars`
3. `.env.production` に `NEXT_PUBLIC_SITE_URL=<公開する URL>` を書く（ビルドのときに埋め込まれる。違うと、POST が CSRF の確認で拒まれる）
4. `npm run preview` で、Workers のランタイムで動くことを確認する（http://localhost:8787）
5. `npm run deploy`

秘密の値は `npx wrangler secret put <名前>` で登録します。

## 注意

- `proxy.ts`（Node.js の middleware）の対応は、OpenNext では**実験的**です。`@opennextjs/cloudflare` を上げたら、`npm run preview` で trace ID のログが出ることを確認してください。
- ネイティブアドオンを持つライブラリは動きません。
