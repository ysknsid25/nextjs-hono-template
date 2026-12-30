# 認証の防御機構: 入口ごとの確認を Linter で強制し、Hono の middleware と認証の契約で多層に守る

## ステータス

- [x] ACCEPTED
- [ ] REJECTED
- [ ] SUSPENDED

テンプレートから引き継いだ決定。ログインを作らないリポジトリでは、②の CSRF と `route.ts` の Hono への一本化だけが当てはまる。③の保存先の契約は、保存先を足すときに作る。

## コンテキスト

Next.js でリクエストを受ける入口は、次の3つである。

- `page.tsx` へのリクエスト
- `route.ts` への各種 HTTP メソッドによるリクエスト
- Server Action の POST

Next.js には、この3つをすべて判別して受け止める middleware がない。`proxy.ts` はパスで判定するが、Server Action の POST はどのパスに送っても動くので、パスでは守れない。公式の推奨は「各 page・Server Action・Route Handler の中で毎回確かめる」（`node_modules/next/dist/docs/01-app/02-guides/data-security.md`）だが、これは書き忘れたら侵害される構造である。

### 要件

| # | 要件 | 背景 |
| --- | --- | --- |
| 1 | 確認を書き忘れても、そのまま侵害されない。ログインせずに使ってよいものだけを明示し、ほかはすべて拒む | セキュリティが最優先 |
| 2 | 仕組みがシンプルで、Next.js の標準の書き方から外れすぎない | 独自の仕組みは、それ自体が漏れの原因になる |
| 3 | 1か所の綻びで、影響がすべての入口に広がらない | 多層防御 |
| 4 | 固定費とデプロイ先を増やさない | できるだけお金をかけない |
| 5 | 外部サービスの差し替えやすさ（腐敗防止層）を崩さない | AGENTS.md: 外部サービスとの境界 |

## 意思決定

| 案 | 書き忘れたとき | 1か所の綻びの影響 | Next.js の書き方 |
| --- | --- | --- | --- |
| proxy で cookie の有無だけを見る | 侵害される | ー | 保てる |
| 各 page・Server Action で確かめる（Next.js の推奨） | 侵害される | その入口だけ | 保てる |
| Hono を唯一のバックエンドにし、Server Action を原則禁止にする | 侵害されない | すべての入口に及ぶ | 大きく外れる |
| ✅ 入口ごとの確認を Linter で強制し、Hono の middleware と認証の契約を重ねる | Linter で止まり、すり抜けても契約で止まる | その入口だけ（契約で止まる） | 保てる |

### 構成

| 層 | 守るもの | すり抜けたときに止めるもの |
| --- | --- | --- |
| ① `withAuth` + Linter | `page.tsx` と Server Action。`withAuth` にコールバックを渡して作り、ログインしていなければ `/login` へ移す。`withAuth` を通らない page の default export、`'use server'` のファイルの export、関数の中の `'use server'` は Linter のエラーにする | ③ |
| ② Hono の middleware | `route.ts`。Hono に一本化し、全ルートに CSRF → 認証の順でかける。ログインせずに使ってよいルートだけを認証より前に並べる | ③ |
| ③ 認証の契約 | 認証者にしか許さない操作（repository など）。セッションを確かめる口（`getRepository`）からしか手に入らない。確かめずに得るには `skipVerifySession: true` の明示が要り、そのとき返すのは読み取り専用 | ー（最終防衛ライン） |
| ④ Linter | 契約を飛ばした import（`no-restricted-imports`） | ③ |

決めたルール：

- 認証がいらないところ（公開ページ・ログインなど）だけ、`// eslint-disable-next-line local/require-auth -- 理由` で Linter のエラーを握り潰す。握り潰した箇所は、必ずコードに痕跡が残り、レビューで見つけられる。
- 不要になった握り潰しは、Linter のエラーにする（`reportUnusedDisableDirectives`）。
- 持ち主は、必ず確かめたセッションの uid から決める。入力から uid を受け取らない。

### CSRF 対策

- Server Action は、Next.js の組み込みの確認（POST だけを許す、Origin と Host を比べる）に任せる。
- `route.ts`（Hono）は Next.js の確認の対象外なので、GET/HEAD 以外のすべてのリクエストで、`Origin` が `SITE_URL` のオリジンと一致することを必須にし、`Sec-Fetch-Site` があれば `same-origin` であることを確かめる。

### 採用理由

- **書き忘れが、侵害ではなく Linter のエラーとして表に出る。** 入口を足すたびに確認を書く必要はあるが、書き忘れは CI で止まる（要件 1）。
- **すり抜けても、契約で止まる。** Linter を握り潰しても、認証者にしか許さない操作は契約を通らなければ手に入らない（要件 1・3）。
- **Next.js の書き方を保てる。** Server Action はそのまま使え、独自の窓口やヘッダの引き継ぎが要らない（要件 2）。
- **影響を入口ごとに留められる。** 確認は入口ごとに行うので、1か所の綻びがすべての入口に広がらない（要件 3）。
- **Next.js の中で完結する。** デプロイ先も呼び出しの料金も増えない（要件 4）。
- **外部サービスの境界を崩さない。** 認可は外部サービスの層ではなく、契約（約束の層）で決まる（要件 5）。

## 導入による影響と効果

### Pros

- 認証の確認の書き忘れが、Linter のエラーとして CI で止まる。
- 認証がいらない箇所が、握り潰しのコメントとしてコードに残り、レビューで一覧できる。
- Server Action と `useActionState` などを、Next.js の標準の書き方のまま使える。

### Cons

- 入口を足すたびに `withAuth` で包む必要がある（書き忘れは Linter で止まる）。
- Linter のルールを自作して保守する。
- 1回のリクエストで、`withAuth` と契約がそれぞれセッションを確かめることがある。認証の仕組みへの問い合わせが重ならないよう、React の `cache()` で結果を共有する。
- `route.ts` の CSRF 対策は、自分で保守する。
