'use client';

import { useState, useTransition } from 'react';
import { browserAuth } from '@/app/_lib/auth/browser';

type Props = {
  label: string;
  failedMessage: string;
  signingInMessage: string;
  /** ログインの証明をサーバーへ渡す Server Action */
  signIn: (input: { token: string }) => Promise<void>;
  getProof?: () => Promise<string>;
};

const GITHUB_MARK = 'M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z';

/** ポップアップはクリックの直後に開かないとブラウザに止められるので、ほかの待ちより先に開く */
export function GitHubSignIn({ label, failedMessage, signingInMessage, signIn, getProof = browserAuth.signInWithGitHub }: Props) {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  /** ポップアップが閉じてから移動するまで、サーバーがセッションを作るのを待つ。ログイン画面に戻ったように見えないよう、途中であることを出す */
  const [signingIn, setSigningIn] = useState(false);

  /** クリックされたとき、ポップアップでログインを始める */
  const onClick = () => {
    const proof = getProof();
    setFailed(false);
    /** signIn は移動のために例外を投げる（redirect）ので、捕まえるのはポップアップでのログインの失敗だけにする */
    startTransition(async () => {
      let token: string;
      try {
        token = await proof;
      }
      catch {
        setFailed(true);
        return;
      }
      setSigningIn(true);
      await signIn({ token });
    });
  };

  if (signingIn) {
    return (
      <p role="status" className="m-0 flex h-[42px] items-center justify-center gap-2.5 text-sm text-muted-foreground">
        <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
        {signingInMessage}
      </p>
    );
  }

  return (
    <div className="grid gap-2.5">
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        className="flex h-[42px] items-center justify-center gap-2.5 rounded-md border border-input bg-background font-medium text-foreground shadow-xs outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-[18px] shrink-0"><path d={GITHUB_MARK} /></svg>
        {label}
      </button>
      {failed && <p role="alert" className="m-0 text-center text-xs text-destructive">{failedMessage}</p>}
    </div>
  );
}
