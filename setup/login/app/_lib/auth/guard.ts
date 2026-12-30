import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { alchemist, type Substance } from '@/alchemy';
import { LOG_EVENT } from '../log';
import { PATHS } from '../paths';
import { requestLog } from '../request-log';
import { SESSION_COOKIE, type SessionCredential, verifySessionCookie } from '.';

export type AuthContext = { uid: Substance<'uid'>; credential: SessionCredential };

export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  const credential = { session: (await cookies()).get(SESSION_COOKIE)?.value };
  const uid = await verifySessionCookie(credential.session);
  return uid ? { uid: alchemist.transmute.uid(uid), credential } : null;
});

/** page.tsx と Server Action は、これで包んで作る（Linter で強制する） */
export const withAuth = <A extends unknown[], R>(callback: (context: AuthContext, ...args: A) => Promise<R>) =>
  async (...args: A): Promise<R> => {
    const context = await getAuthContext();
    const log = await requestLog();
    if (!context) {
      log.warn({ event: LOG_EVENT.authRejected });
      redirect(PATHS.login);
    }
    log.info({ event: LOG_EVENT.authVerified, uid: context.uid });
    return callback(context, ...args);
  };
