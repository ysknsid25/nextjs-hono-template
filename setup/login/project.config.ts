/** リポジトリごとに違うテストの設定。vitest.config.ts と playwright.config.ts はどのリポジトリでも同じにして、ここだけを変える */
export type ProjectConfig = {
  /** テストで使う Firebase Emulator。使わないリポジトリでは null */
  emulator: null | {
    /** テストと、テストが起動する Next.js に渡す環境変数 */
    env: Record<string, string>;
  };
  /** データの状態がほかの e2e と違うなど、並べて流せない spec */
  isolatedSpecs: RegExp;
  /** カバレッジを測らないファイル（値やテキストを並べただけのもの） */
  coverageExclude: string[];
};

export const project: ProjectConfig = {
  emulator: {
    env: {
      GCLOUD_PROJECT: 'demo-template-app',
      FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
      NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
    },
  },
  isolatedSpecs: /(?!)/,
  coverageExclude: [],
};
