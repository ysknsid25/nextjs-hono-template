import type { Metadata } from 'next';
import { signIn } from '@/app/_actions/session';
import { GitHubSignIn } from './_components/github-sign-in';

export const metadata: Metadata = { title: 'ログイン' };

const FAILED_MESSAGE = 'ログインできませんでした';

/** ログインのページ */
// eslint-disable-next-line local/require-auth -- ログインする前に開くページ
export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { state } = await searchParams;
  return (
    <main className="grid place-items-center px-4 py-12">
      <section aria-labelledby="login-title" className="grid w-full max-w-sm gap-5 rounded-lg border border-border px-7 py-8">
        <h1 id="login-title" className="text-center text-xl">ログイン</h1>
        {state === 'failed' && <p role="alert" className="text-center text-sm text-destructive">{FAILED_MESSAGE}</p>}
        <GitHubSignIn label="GitHub で続ける" failedMessage={FAILED_MESSAGE} signingInMessage="ログインしています" signIn={signIn} />
      </section>
    </main>
  );
}
