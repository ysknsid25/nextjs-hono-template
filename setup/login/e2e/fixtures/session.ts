import type { BrowserContext } from '@playwright/test';
import { auth, SESSION_COOKIE } from '@/app/_lib/auth';

/** ログイン画面を通さずに、そのユーザーでログインした状態にする（Emulator でだけ使える） */
export const signInAs = async (context: BrowserContext, uid: string, baseURL: string) => {
  await context.addCookies([{ name: SESSION_COOKIE, value: await auth.createSessionForTest(uid), url: baseURL }]);
};
