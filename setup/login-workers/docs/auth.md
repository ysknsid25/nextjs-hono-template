# ログイン（Firebase Auth・Cloudflare Workers）

`firebase-admin` は Workers で動かないので、`jose` でのトークンの検証と、Identity Toolkit の REST API を使います（`app/_lib/auth/firebase/`）。

手元では Auth Emulator を使います（`npm run dev`）。`npm run preview` で試すときは、`.dev.vars` を用意し、`NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 npm run preview` をほかの端末の `npm run emulators` と一緒に実行します。

## 本番の前に

本番の Firebase につないだ確認は、テンプレートではしていません。最初のデプロイで、ログインとログアウトを必ず確かめてください。

1. GitHub の OAuth App を作る。Authorization callback URL は `https://<プロジェクトID>.firebaseapp.com/__/auth/handler`
2. Firebase コンソールの Authentication で GitHub を有効にし、承認済みドメインに公開するドメインを足す
3. `.env.production` に、ブラウザ用の値（公開してよい値）を書く

   ```sh
   NEXT_PUBLIC_FIREBASE_API_KEY=
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=
   NEXT_PUBLIC_FIREBASE_APP_ID=
   ```

4. 役割が「Firebase Authentication 管理者」だけのサービスアカウントを作り、鍵の JSON を `npx wrangler secret put FIREBASE_SERVICE_ACCOUNT` で登録する。鍵のファイルはリポジトリに置かず、登録したら消す

`FIREBASE_AUTH_EMULATOR_HOST` は、本番の vars や secret に**絶対に登録しないでください**。Emulator のトークンには署名がありません。
