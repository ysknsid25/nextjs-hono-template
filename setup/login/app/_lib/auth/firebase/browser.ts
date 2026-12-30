import { type Auth, browserPopupRedirectResolver, connectAuthEmulator, GithubAuthProvider, inMemoryPersistence, initializeAuth, signInWithPopup, signOut } from '@firebase/auth';
import { getBrowserApp } from '../../firebase/browser-app';
import type { BrowserAuth } from '../browser';

let auth: Auth | undefined;

/** ログインの状態はメモリにだけ置き、ブラウザの保存領域には残さない */
const getAuth = () => {
  if (auth) return auth;
  const emulatorHost = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST;
  auth = initializeAuth(getBrowserApp(), { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver });
  if (emulatorHost) connectAuthEmulator(auth, `http://${emulatorHost}`, { disableWarnings: true });
  return auth;
};

export const firebaseBrowserAuth: BrowserAuth = {
  /** GitHub でポップアップからログインし、ID トークンを返す */
  signInWithGitHub: async () => {
    const current = getAuth();
    try {
      const { user } = await signInWithPopup(current, new GithubAuthProvider());
      return await user.getIdToken();
    }
    /** 画面が切り替わってもメモリは残るので、ID トークンを取り直せる状態を残さない。失敗したときも捨てる */
    finally {
      await signOut(current);
    }
  },
};
