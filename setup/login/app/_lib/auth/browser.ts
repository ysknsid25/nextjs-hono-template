import { firebaseBrowserAuth } from './firebase/browser';

export type BrowserAuth = {
  /** GitHub でログインし、サーバーに渡すログインの証明を返す。ブラウザにはログインの状態を残さない */
  signInWithGitHub: () => Promise<string>;
};

/** 認証の仕組みを替えるときは、ここだけを新しい実装に向ける */
export const browserAuth: BrowserAuth = firebaseBrowserAuth;
