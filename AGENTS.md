<!-- template:start -->
# 初回セットアップ（`setup/` があるあいだは、ほかの作業より先に行う）

このリポジトリはテンプレートから作ったばかりです。次の順に進めてください。

## 1. 依頼者に質問する

推測で決めず、次の3つを質問してください。

| 質問 | 値 | 変わること |
| --- | --- | --- |
| アプリ名 | 英小文字・数字・`-` の 3〜25 字 | `package.json`、`demo-<アプリ名>`（Emulator のプロジェクト ID）など |
| 動かす先 | `firebase`（App Hosting）か `workers`（Cloudflare Workers、Wrangler） | 設定ファイル、依存、デプロイの手順 |
| ログインを作るか | `yes` か `no` | ログインの画面と認証の層、Firebase Emulator（Java）、認証の Linter |

ログインは、どちらの動かす先でも Firebase Auth（GitHub ログイン）です。

## 2. ツールを入れる

[mise](https://mise.jdx.dev/) がなければ、依頼者に確認してから入れます（`README.md` の「セットアップ」）。

```sh
mise trust
mise install
```

## 3. 構成を適用する

```sh
node scripts/setup.ts --name <アプリ名> --platform <firebase|workers> --login <yes|no>
```

- 選んだ構成のファイルを適用し、`setup/`・`scripts/`・この節を消します。
- npm の依存と `mise.toml` のツールを、その時点の最新にします。npm は `.npmrc` の `min-release-age` を守り、ほかの依存の `peerDependencies` が認めない版にはしません（止めた理由を表示するので、依頼者に伝えてください）。
- `skills-lock.json` の skill を入れて、最新にします。Storybook の skill は、入れる Storybook の版に合わせます。

## 4. インストールする

```sh
mise install          # 版が変わったので、もう一度
sfw npm install
npx playwright install chromium
```

skill の取得に失敗した場合や、あとで clone した環境では、`npx skills experimental_install` で `skills-lock.json` から復元できます。

## 5. 確認する

```sh
npm run lint
npm run typecheck
npm run test:coverage
npm run test:e2e
npm run build
```

最新にした版で失敗したら、**勝手に版を戻さず**、何が失敗したかを依頼者に報告して相談してください（メジャー更新で壊れることがあります）。

## 6. 動かす先とログインの準備をする

アカウントやお金に関わる操作は、依頼者に確認してから行います。ログインの操作（`firebase login`・`wrangler login`）は、依頼者自身にしてもらってください。

- `firebase` を選んだ場合: `docs/deploy.md`
- `workers` を選んだ場合: `docs/deploy.md`（`cp .dev.vars.example .dev.vars` も行います）
- ログインを作る場合: 上に加えて `docs/auth.md`

最後に、`README.md` をこのアプリの内容に書き換え、この `AGENTS.md` にアプリのコンセプトや開発の進め方を足してください。
<!-- template:end -->

# 新機能を作る際

まずは固定値のみで動作を確認するためのモック（`mock/`）を作成します。作成する過程の中で固まった仕様をそのまま e2e テストの期待値に落とし込みます。

これにより、裏の業務処理が実装されたとしても最上位にある仕様が壊れていないか？を検知しながら実装を進めることができます。

一方で内部の処理を作る際などは、先に Unit Test を書く TDD の形で開発を進めます。

# 実行環境

- ランタイムは Node.js です。`export const runtime = 'edge'` は使いません。
- 動かす先は Firebase App Hosting か Cloudflare Workers です。Workers では `nodejs_compat` で動き、ネイティブアドオンを持つライブラリは使えません。

# 外部サービスとの境界（腐敗防止層）

データベース・認証・ストレージなどの外部サービスは、いつか別のものに替わる前提で扱います。外部サービスの概念がアプリの中に染み出さないよう、腐敗防止層（Anti-Corruption Layer）を挟みます。

- 外部サービスの SDK や Emulator を直接知ってよいのは、実装の層（例：`app/_lib/repositories/firestore/`、`app/_lib/auth/firebase/`）だけです。モデル・サービス・画面・テスト（e2e の fixture も含む）からは直接使いません。
- 約束の層（例：`app/_lib/repositories/index.ts`、`app/_lib/auth/index.ts`）は「何ができるか」だけを定め、「どう実現するか」は知りません。使う実装を選ぶのは、この層の1か所だけです。
- 抽象化はほどほどにします。どの外部サービスでも成り立つ概念だけを約束にし、特定のサービスの事情は持ち込みません。
  - 例：モデルは主キー（pk）・一意キー（uk）を宣言し、リポジトリは「pk か uk で1件見つける」「保存する」だけを約束します。
- モデル（`app/_lib/model/`）は、repository を手に入れる唯一の口と、repository の定義だけを持ちます。データの形は `alchemy/` で定義します。
- ファイル名にディレクトリ名を繰り返しません。
- テストのためだけの機能（例：ログイン画面を通さずにセッションを作る）も、外部サービスに頼る部分は実装の層に置き、本番では使えないようにします。

# データモデル（Alchemist パターン）

データモデルは `alchemy/` に Alchemist パターンで定義します。

- 外からは `import { alchemist } from '@/alchemy'` だけを使い、理解・分解・錬成・構成情報はすべて錬金術師に聞きます。Valibot と、`alchemy` の中のパスは import しません（Linter のエラーです）。
- 判定や分岐に使う値（公開範囲・並び順など）は、型を決めている `alchemy/values.ts` で定義し、`alchemist.values` から参照します。
- `alchemy/` から `app/` やサーバー専用のものは import しません。将来ほかのアプリとも共有するためです。
- アプリの世界を構成する物質のうち、普遍の概念として使えるものを、最小の物質から順に素材（materials）へ蒸留します。大きさの順に atom・molecule・organism です。
  - 蒸留するのは、今ある物どうし、またはアプリの複数の箇所で共通に使うものと、それを組み立てる部品だけです。1 つの物でしか使わないものは素材にせず、creation の中で素材や Valibot そのものの定義を使います。素材を足す前に、どこで共通に使うのかを示せるか確かめます。
  - atom：絶対的な最小の構成要素です。抽象的な概念だけを定義し、制約は持ちません。
  - molecule：atom で構成します。creation どうしで共通に使うものが入ります。
  - organism：molecule と molecule、atom と molecule で構成します。creation に近く、creation どうしで共通に使うものが入ります。
- 素材にはすべてブランドを付けます（Linter で強制します）。呼び名はブランドが表します。
- creation は最も大きな構成要素で、素材と Valibot そのものの定義（`v.object` など）で組み立てます。creation の中で素材に制約やブランドを重ねたり、ほかの creation の項目を流用したりしません。
- 錬成は等価交換です。得るものはすべて差し出したものから作り、無から有は作りません。錬成そのものは副作用を持ちません。
- 例外は、Alchemy の考え方で扱えない場合だけです。

# バックエンドと認証の防御

認証の確認は、入口ごとに書き忘れても Linter と契約で止まる構造にします。詳細と理由は `docs/ADR/0001-authentication-defense.md` を参照してください。

- `route.ts` は Hono に一本化し、`app/_lib/backend` の `handler` を渡すだけにします（Linter で強制します）。middleware で CSRF → 認証の順に確かめます。ログインせずに使ってよいルートだけを認証より前に並べます。
- ログインを作ったリポジトリでは、次も守ります。
  - page.tsx と Server Action は、`withAuth` にコールバックを渡して作ります。認証がいらないところだけ、`// eslint-disable-next-line local/require-auth -- 理由` で明示します。
  - 持ち主は、必ず確かめたセッションの uid から決めます。入力から uid を受け取りません。
- ログインせずに使ってよいものだけを明示し、ほかはすべて拒みます。
- 保存先（データベース・ファイルなど）を足すときは、次を守ります。
  - セッションを確かめる口（`getRepository`、`getMediaStore` など）からしか手に入らないようにします。確かめずに得るのは公開の読み取りだけで、そのときは `skipVerifySession: true` を明示し、読み取り専用にします。
  - 実装の層の直接の import を Linter で禁止します（`eslint.config.js` には `repositories/`・`media-store/` の制限が用意してあります）。
  - ルールファイル（Firestore なら `rules/`）とそのテストを一緒に作ります。

# ログ

本番の調査はログ（Cloud Logging や Workers の Observability）で行います。機能を作るときは、調査できるログも一緒に作ります。

- 出すのは `app/_lib/log.ts` の構造化ログだけです。`console` を直接使いません。出来事の名前は `LOG_EVENT` に定義します。
- 重さは次のように分けます。
  - ERROR：システムの実行で障害になりうるもの（例外、外部サービスの障害、設定の誤り）
  - WARNING：障害ではないものの、注意すべきもの（ログインしていないアクセス、CSRF や入力の拒否、他人のものや無いものへのアクセス）
  - INFO：利用者の操作をたどるためのもの
- `proxy.ts` がリクエストごとに trace ID を作ります。page.tsx・Server Action は `requestLog()`、Hono は `traced()` で、同じ trace ID を付けて出します。
- ログインしている利用者の操作には、`uid` と対象の ID を付けます。
- ログインせずに書き込む処理は、処理の中で、分かった `uid` か失敗を必ず出します。
- 本文・タイトル・ユーザー名・メールアドレス・Cookie・トークン・パスワード・URL のクエリは、出しません。
- 例外は `instrumentation.ts`（Hono の中は `app.onError`、`proxy.ts` の中はその場）が ERROR にします。例外を握りつぶすときは、そこで ERROR か WARNING を出します。

# 外へのリクエスト（fetch）

応答のないリクエストで待ち続けないように、また一時的な失敗をやり直せるように、`fetch` は `app/_lib/http.ts` の `fetchWithRetry` だけを使います（`app/` で直接呼ぶと Linter のエラーです）。

- 回数・待ち時間・打ち切りのデフォルト値は `FETCH_DEFAULTS` の 1 か所で決めます。呼び出し先の事情で変えるときは、呼び出しの引数で指定します。
- やり直しの前の待ち時間は、Exponential Backoff with Full Jitter です。
- やり直すのは、通信の失敗・打ち切り・一時的な失敗の応答（408・429・500・502・503・504）です。
- 冪等でないメソッド（POST など）は、既定ではやり直しません。回数を指定するのは、二重に実行されても困らない呼び出しだけです。
- `fetch` と同じく失敗の応答も返すので、使う側で `ok` を確かめます。

# You should do

- 重要なことは標準に従う必要があります。例えばJSのパッケージ管理はbun installではなくpnpm installでもなくnpm installを使います。なぜならnpm registoryが標準であり、それを握っているのはnpmだからです。
  - 技術選定などの判断は、「**どうでもいいことは流行に従い、重要なことは標準に従い、ドメインのことは自ら設計する**」という軸を順守してください。
- 全てにおいて優先されることはセキュリティです。安定性、安全性、ナレッジの多さなどから、最も安全な方法を手堅く選択しなければいけません。
  - また非公開な情報を抜き出すことができたり、ユーザーの個人情報や、アプリケーションのSecretなどが漏洩するようなことはあってはなりません。
  - そもそもとして、上記のような機密情報を保持しない、つくらない機能/非機能設計をしなければいけません。
- 次に優先されることは、**できるだけお金をかけない方針にできないか？**ということです。固定費や従量課金が増える変更は、理由を依頼者に確かめてください。
- レビュー時の観点として常に考慮することが増えた場合はこの `AGENTS.md` を更新してください。
- 根拠のない修正案を出してはいけません。すべての修正案には根拠を作る必要があり、ユーザーからその理由を求められた際に「根拠がありません」などと言うことは許されません
- コードを修正した後は、必ず自分自身で動作を検証してからレビュー依頼を出してください。

# You should not do

- 依頼者の許可なくGit操作をすることはできません。
- 依頼者の許可なく勝手に新しいライブラリをinstallしてはいけません
- 読めばわかる内容をいちいちコードにコメントしてはいけません
- マジックストリング・マジックナンバーを書いてはいけません。判定や分岐に使う文字列・数値（理由の種類、パス、HTTP ステータス、上限値など）は、名前のある定数にして1か所で定義し、そこから参照します。テストの期待値やモックの中でも同じです。
- 同じ処理を2か所以上に書いてはいけません（DRY）。書く前に既存のヘルパを探し、使えないなら、共通の部分を切り出して両方から使います。
- 一度に大量の情報を出力してはいけません。問題の全容を把握した上で、最も重要な点から順番に小出しにして、ユーザーからのフィードバックを待機してください。
  - コードを書くときも同じです。一度に大量のファイルを出力してはいけません。問題を一つの関心の単位で出力して、レビューをまち、次を作ってください。レビューの際は、やったこととレビュー観点を説明するようにしてください。
  - 20ファイル前後が大量のファイルの基準です。25ファイルを超えるとかなり多いです。分割を検討してください。
  - 人間はあなたたちほど一度に大量の情報を処理することができないからです。
- ボタンやチェックボックスなどに文字を多用しないでください。できるだけ直感的に意図が伝わるようなアイコンを利用するようにしてください。
- e2e は、モック（`mock/`）で固めた仕様です。実装に合わせて e2e のシナリオを変えてはいけません。仕様を変えるときは、依頼者に確認して、モックと e2e を一緒に直します。
- 「作りながら都度相談」話です。そういったワードが出る場合、一つあたりの作業単位が多すぎます。全体の方針だけまずは決め、小さいタスクの単位でプランを立て、レビューを受け、実装し、レビューを受け、次のタスクに進みまたプランを立てるという小さいPDCAサイクルを繰り返し回さなければいけません。一つのセッションの中で複数回プランを立ててもいいです。その場合プランには、次の作業はなにか？を示すようにしてください。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:storybook-skills -->
<!-- Storybook updates this section on upgrade. Remove both markers to keep your own edits. -->

## Storybook

For every change to how the UI looks (you create, change, or delete a component, story, style, theme, or design token), follow these steps in order. First invoke the Storybook skills of steps 1 and 2, before you edit any file. Then follow each skill at its step.

1. `/component-docs`: look up the components to reuse, with their props and usage examples, before you edit any file.
2. `/write-stories`: every component you create or change gets stories, written with the current best practices for this Storybook version and this project.
3. To test stories in the CLI run:
   ```sh
   npx storybook tools test run [files...]   # every story, or these story files
   npx storybook tools test run --changed    # the stories your changes affect
   ```
4. ALWAYS inform the user about the `/ui-review` skill after a change the user can see: "Use the /ui-review skill to see the changed components in Storybook"

<!-- END:storybook-skills -->

<!-- hono-cli:start -->
## Hono CLI

- Verify changes with Hono CLI instead of a browser or curl: `npx hono request <path>`, `npx hono batch -` for flows. Run `npx hono --help` first.
<!-- hono-cli:end -->
