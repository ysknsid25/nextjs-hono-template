# ログイン（Firebase Auth・App Hosting）

手元では Auth Emulator を使うので、設定は要りません（`npm run dev`）。本番の前に、次を行います。

1. GitHub の OAuth App を作る。Authorization callback URL は `https://<プロジェクトID>.firebaseapp.com/__/auth/handler`
2. Firebase コンソールの Authentication で GitHub を有効にし、Client ID と Client secret を登録する（secret はリポジトリに書かない）
3. Authentication の「承認済みドメイン」に、公開するドメインを足す
4. ウェブアプリを登録する。App Hosting がビルドのときに `FIREBASE_WEBAPP_CONFIG` を渡すので、ブラウザ用の値は自動で埋め込まれる

サーバーは、App Hosting のサービスアカウントで `firebase-admin` を使います。鍵のファイルは作りません。
