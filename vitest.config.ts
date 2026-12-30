import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { project } from './project.config';

const dirname = path.dirname(fileURLToPath(import.meta.url));

const LOGIC_LAYERS = ['alchemy/**/*.ts', 'app/_lib/**/*.ts', 'app/_actions/**/*.ts'];

/** 業務ロジックの層にあるが、ブラウザでしか動かないもの。Node のテストでは動かせないので測らない */
const BROWSER_ONLY = ['app/_lib/auth/browser.ts'];

/**
 * カバレッジは 2 つに分けて測る。画面から読まれるファイルを Node とブラウザ（Storybook）の両方で読むと、
 * 変換の違いでソースマップの関数の位置がずれ、1 つの関数が 2 つと数えられるため。scope は package.json の test:coverage が渡す
 */
const COVERAGE_SCOPES = {
  /** 業務ロジックとデータモデル。Node のテスト（unit・emulator）だけで測る */
  logic: { include: LOGIC_LAYERS, exclude: BROWSER_ONLY, reportsDirectory: 'coverage/logic' },
  /** 画面。Node の画面のテストと、Storybook のテストで測る */
  ui: { include: ['app/**/*.ts', 'app/**/*.tsx'], exclude: LOGIC_LAYERS, reportsDirectory: 'coverage/ui' },
} as const;

const coverageScope = COVERAGE_SCOPES[process.env.COVERAGE_SCOPE as keyof typeof COVERAGE_SCOPES] ?? COVERAGE_SCOPES.logic;

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
    alias: { 'server-only': 'next/dist/compiled/server-only/empty.js' },
  },
  test: {
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      include: [...coverageScope.include],
      reportsDirectory: coverageScope.reportsDirectory,
      /** 画面の組み立て（layout・page など）と、handler を渡すだけの route.ts（Linter で強制する）は除く */
      exclude: [
        ...coverageScope.exclude,
        ...project.coverageExclude,
        '**/*.test.{ts,tsx}',
        '**/*.stories.{ts,tsx}',
        '**/*.d.ts',
        '**/layout.tsx',
        '**/page.tsx',
        '**/route.ts',
        'app/global-not-found.tsx',
        'app/global-error.tsx',
      ],
      thresholds: {
        statements: 95,
        functions: 95,
        branches: 95,
        lines: 95,
      },
      reporter: ['text', 'json-summary', 'json'],
      reportOnFailure: true,
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['app/**/*.test.{ts,tsx}', 'alchemy/**/*.test.ts', 'eslint/**/*.test.ts'],
          exclude: ['**/*.emulator.test.ts'],
        },
      },
      /** 外部サービスの実装の層を、Firebase Emulator につないで確かめる */
      {
        extends: true,
        test: {
          name: 'emulator',
          include: project.emulator ? ['{app,rules}/**/*.emulator.test.ts'] : [],
          globalSetup: project.emulator ? ['./vitest.emulator-setup.ts'] : [],
          env: project.emulator?.env ?? {},
        },
      },
      /**
       * ストーリーを1つずつ描いて、エラーとアクセシビリティの問題がないかを確かめる（スモークテスト）。
       * 色のコントラストはテーマで変わるので、ライトとダークの両方で流す
       */
      ...(['light', 'dark'] as const).map(theme => ({
        extends: true,
        plugins: [
          storybookTest({
            configDir: path.join(dirname, '.storybook'),
          }),
        ],
        define: { __STORYBOOK_THEME__: JSON.stringify(theme) },
        test: {
          name: `storybook (${theme})`,
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: 'chromium' as const }],
          },
        },
      })),
    ],
  },
});
