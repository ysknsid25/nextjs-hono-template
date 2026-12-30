'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { alchemist } from '@/alchemy';
import { auth, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from '../_lib/auth';
import { LOG_EVENT } from '../_lib/log';
import { PATHS } from '../_lib/paths';
import { requestLog } from '../_lib/request-log';

/** Server Action は外から直接呼べるので、受け取った値はすべて疑ってから使う */
// eslint-disable-next-line local/require-auth -- ログインする前の人が呼ぶ
export const signIn = async (input: unknown) => {
  const log = await requestLog();
  const proof = alchemist.understand.signIn(input);
  const uid = proof.ok ? await auth.verifyIdentity(proof.value.token) : null;
  if (!proof.ok || !uid) {
    log.warn({ event: LOG_EVENT.signInFailed });
    redirect(PATHS.loginFailed);
  }

  const session = await auth.createSession(proof.value.token);
  (await cookies()).set(SESSION_COOKIE, session, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  log.info({ event: LOG_EVENT.signedIn, uid });
  revalidatePath(PATHS.lp, 'layout');
  redirect(PATHS.home);
};

/** ログアウトする。セッションを無効にして、入口へ戻る */
// eslint-disable-next-line local/require-auth -- セッションが壊れていても、cookie を消してログアウトできるようにする
export const signOut = async () => {
  const store = await cookies();
  const session = store.get(SESSION_COOKIE)?.value;
  const uid = session ? await auth.verifySession(session) : null;
  if (uid) await auth.revokeSessions(uid);
  (await requestLog()).info({ event: LOG_EVENT.signedOut, uid: uid ?? undefined });
  store.delete(SESSION_COOKIE);
  redirect(PATHS.lp);
};
