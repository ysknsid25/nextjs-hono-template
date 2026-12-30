import { describe, expect, it } from 'vitest';
import { firebaseAuth } from '.';

/** 失効は秒の単位で比べるので、ログインと失効を別の秒にする */
const nextSecond = () => new Promise(resolve => setTimeout(resolve, 1100));

describe('firebaseAuth（Emulator）', () => {
  it('作ったセッションから uid が分かり、失効させると使えなくなる', async () => {
    const uid = `user-${crypto.randomUUID()}`;
    const session = await firebaseAuth.createSessionForTest(uid);
    expect(await firebaseAuth.verifySession(session)).toBe(uid);
    await nextSecond();
    await firebaseAuth.revokeSessions(uid);
    expect(await firebaseAuth.verifySession(session)).toBeNull();
  });

  it.each(['', 'forged', 'a.b.c'])('正しくないセッションと証明は null にする（%s）', async (value) => {
    expect(await firebaseAuth.verifySession(value)).toBeNull();
    expect(await firebaseAuth.verifyIdentity(value)).toBeNull();
  });
});
