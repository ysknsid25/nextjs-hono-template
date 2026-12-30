# デプロイ（Firebase App Hosting）

App Hosting は Blaze（従量課金）プランが必要です。作る前に、依頼者に費用を確認します。

1. `npx firebase login`
2. Firebase のプロジェクトを作る（または選ぶ）: `npx firebase use --add`
3. Firebase コンソールの App Hosting でバックエンドを作り、GitHub のリポジトリと公開するブランチをつなぐ
4. `apphosting.yaml` の `NEXT_PUBLIC_SITE_URL` を公開する URL にする（違うと、POST が CSRF の確認で拒まれる）
5. つないだブランチに push するとデプロイされる

秘密の値は `npx firebase apphosting:secrets:set <名前>` で登録し、`apphosting.yaml` の `secret` で参照します。
