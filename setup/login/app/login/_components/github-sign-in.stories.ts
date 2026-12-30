import { expect, fn } from 'storybook/test';
import preview from '../../../.storybook/preview';
import { GitHubSignIn } from './github-sign-in';

const meta = preview.meta({
  title: 'Login/GitHubSignIn',
  component: GitHubSignIn,
  args: {
    label: 'GitHub で続ける',
    failedMessage: 'ログインできませんでした',
    signingInMessage: 'ログインしています',
    signIn: fn(async () => {}),
    getProof: fn(async () => 'token'),
  },
});

export const Ready = meta.story({});

export const SigningIn = meta.story({
  /** クリックすると、途中の表示になってサーバーへ証明を渡す */
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button'));
    await expect(await canvas.findByRole('status')).toBeVisible();
    await expect(args.signIn).toHaveBeenCalledWith({ token: 'token' });
  },
});

export const Failed = meta.story({
  args: { getProof: fn(async () => Promise.reject(new Error('popup closed'))) },
  /** ポップアップに失敗したら、エラーを出す */
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button'));
    await expect(await canvas.findByRole('alert')).toBeVisible();
  },
});
