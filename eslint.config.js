// For more info, see https://github.com/storybookjs/eslint-plugin-storybook#configuration-flat-config-format
import { existsSync } from 'node:fs';
import storybook from 'eslint-plugin-storybook';
import js from '@eslint/js';
import nextPlugin from '@next/eslint-plugin-next';
import stylistic from '@stylistic/eslint-plugin';
import jsdoc from 'eslint-plugin-jsdoc';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import hono from 'eslint-plugin-hono';
import tseslint from 'typescript-eslint';
import { requireAuth } from './eslint/rules/require-auth.ts';
import { requireBackend } from './eslint/rules/require-backend.ts';
import { requireBrand } from './eslint/rules/require-brand.ts';

// ログインを作ったリポジトリでだけ、page.tsx と Server Action の認証を強制する。どのリポジトリでもこのファイルをそのまま使う
const HAS_LOGIN = existsSync(new URL('./app/_lib/auth/guard.ts', import.meta.url));

// 理解・分解・錬成・構成情報は、すべて錬金術師（@/alchemy）に聞く
const ALCHEMIST_ONLY = [
  { group: ['valibot', 'valibot/*'], message: 'Valibot は alchemy の中だけで使います。alchemist に聞いてください' },
  { regex: '(^|/)alchemy/', message: 'alchemy の中のパスは import しません。@/alchemy の alchemist に聞いてください' },
];

const REPOSITORY_THROUGH_CONTRACT = {
  regex: '(^|/)repositories/firestore',
  allowTypeImports: true,
  message: 'repository は、モデルの get〇〇（認証の契約）を通してだけ手に入れます',
};

const MEDIA_STORE_THROUGH_CONTRACT = {
  regex: '(^|/)media-store/firebase',
  message: 'media store は、getMediaStore（認証の契約）を通してだけ手に入れます',
};

// 外部サービスの管理用の SDK は、認証の確認をすり抜けて何でも読み書きできるので、実装の層だけで使う
const ADMIN_SDK_IN_IMPLEMENTATION = {
  regex: '^firebase-admin(/|$)|(^|/)firebase/admin$',
  message: '管理用の SDK は実装の層だけで使います。約束の層（getRepository、getMediaStore など）を通してください',
};

// alchemy はほかのアプリとも共有するので、アプリ・フレームワーク・サーバー専用のものに頼らない
const ALCHEMY_INDEPENDENT = [
  { regex: '^@/app(/|$)|(^|/)app/', message: 'alchemy から app は import しません' },
  { group: ['server-only', 'next', 'next/*', 'react', 'react/*', 'react-dom', 'react-dom/*', 'firebase', 'firebase/*', 'firebase-admin', 'firebase-admin/*', 'hono', 'hono/*'], message: 'alchemy は、アプリ・フレームワーク・サーバー専用のものに頼りません' },
];

export default [
  {
    ignores: ['mock/', 'setup/', '.next/', '.open-next/', '.wrangler/', 'cloudflare-env.d.ts', 'out/', 'coverage/', 'playwright-report/', 'test-results/', 'storybook-static/', 'next-env.d.ts'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    plugins: { '@next/next': nextPlugin },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
    },
  },
  stylistic.configs.customize({
    indent: 2,
    quotes: 'single',
    semi: true,
    jsx: true,
  }),
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
  },
  {
    // 型は TypeScript が持つので、@param・@returns は求めず、説明があることだけを求める
    files: ['**/*.{ts,tsx}'],
    plugins: { jsdoc },
    rules: {
      'jsdoc/require-jsdoc': ['error', {
        require: {
          ArrowFunctionExpression: true,
          FunctionDeclaration: true,
          FunctionExpression: true,
          MethodDefinition: true,
        },
        // 自動修正は空のコメントを足すだけなので使わない
        enableFixer: false,
      }],
      'jsdoc/require-description': ['error', { contexts: ['any'] }],
      'jsdoc/check-alignment': 'error',
      'jsdoc/check-tag-names': ['error', { typed: true }],
      'jsdoc/no-types': 'error',
    },
  },
  {
    ignores: ['alchemy/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [...ALCHEMIST_ONLY, ADMIN_SDK_IN_IMPLEMENTATION] }],
    },
  },
  {
    files: ['alchemy/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ALCHEMY_INDEPENDENT }],
    },
  },
  {
    ...hono.configs.recommended,
    files: ['app/**/*.ts'],
    rules: {
      ...hono.configs.recommended.rules,
      'hono/max-chain': 'error',
      'hono/max-lines-in-handler': 'error',
    },
  },
  {
    files: ['app/**/*.{ts,tsx}'],
    plugins: { local: { rules: { 'require-auth': requireAuth, 'require-backend': requireBackend } } },
    rules: {
      'local/require-auth': HAS_LOGIN ? 'error' : 'off',
      'local/require-backend': 'error',
      'no-restricted-globals': ['error', { name: 'fetch', message: 'fetch は @/app/_lib/http の fetchWithRetry を使います（打ち切りとやり直しを付けるため）' }],
      'no-restricted-imports': ['error', { patterns: [...ALCHEMIST_ONLY, REPOSITORY_THROUGH_CONTRACT, MEDIA_STORE_THROUGH_CONTRACT, ADMIN_SDK_IN_IMPLEMENTATION] }],
    },
  },
  {
    // fetch を直接呼ぶのは、打ち切りとやり直しを付けるここだけ
    files: ['app/_lib/http.ts'],
    rules: { 'no-restricted-globals': 'off' },
  },
  {
    files: ['alchemy/materials/{atoms,molecules,organisms}/**/*.ts'],
    ignores: ['**/*.test.ts'],
    plugins: { local: { rules: { 'require-brand': requireBrand } } },
    rules: {
      'local/require-brand': 'error',
    },
  },
  {
    // 契約を作るファイルは、自分の実装の層だけを直接使う。ほかの実装の層と管理用の SDK は禁止したまま
    files: ['app/_lib/repositories/index.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [...ALCHEMIST_ONLY, MEDIA_STORE_THROUGH_CONTRACT, ADMIN_SDK_IN_IMPLEMENTATION] }],
    },
  },
  {
    files: ['app/_lib/media-store/index.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [...ALCHEMIST_ONLY, REPOSITORY_THROUGH_CONTRACT, ADMIN_SDK_IN_IMPLEMENTATION] }],
    },
  },
  {
    // 実装の層とそのテストは、管理用の SDK を使う。ほかの実装の層は禁止したまま
    files: ['app/_lib/repositories/firestore/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [...ALCHEMIST_ONLY, MEDIA_STORE_THROUGH_CONTRACT] }],
    },
  },
  {
    files: ['app/_lib/media-store/firebase/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [...ALCHEMIST_ONLY, REPOSITORY_THROUGH_CONTRACT] }],
    },
  },
  {
    files: ['app/_lib/auth/firebase/**', 'app/_lib/firebase/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [...ALCHEMIST_ONLY, REPOSITORY_THROUGH_CONTRACT, MEDIA_STORE_THROUGH_CONTRACT] }],
    },
  },
  ...storybook.configs['flat/recommended'],
];
