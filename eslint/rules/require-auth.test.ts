import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, it } from 'vitest';
import { requireAuth } from './require-auth';

Object.assign(RuleTester, { describe, it, itOnly: it.only });

const ruleTester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});

const PAGE = '/repo/app/(app)/home/page.tsx';
const ACTIONS = '/repo/app/_actions/stacks.ts';
const OTHER = '/repo/app/_components/card.tsx';
const IMPORT = 'import { withAuth } from \'@/app/_lib/auth/guard\';\n';

ruleTester.run('require-auth', requireAuth, {
  valid: [
    { filename: PAGE, code: `${IMPORT}export default withAuth(async ({ uid }) => uid);` },
    { filename: PAGE, code: 'import { withAuth } from \'../../_lib/auth/guard\';\nexport default withAuth(async () => null);' },
    { filename: PAGE, code: 'import { withAuth as guard } from \'@/app/_lib/auth/guard\';\nexport default guard(async () => null);' },
    { filename: PAGE, code: `${IMPORT}export const metadata = {};\nexport default withAuth(async () => null);` },
    { filename: ACTIONS, code: `'use server';\n${IMPORT}export const save = withAuth(async ({ uid }) => uid);` },
    { filename: ACTIONS, code: `'use server';\n${IMPORT}export type State = { ok: boolean };\nexport const save = withAuth(async () => null);` },
    { filename: OTHER, code: 'export default function Card() { return null; }' },
    { filename: OTHER, code: 'export async function helper() {}' },
  ],
  invalid: [
    { filename: PAGE, code: 'export default async function Page() { return null; }', errors: [{ messageId: 'page' }] },
    { filename: PAGE, code: 'const Page = async () => null;\nexport default Page;', errors: [{ messageId: 'page' }] },
    {
      filename: PAGE,
      code: 'const withAuth = (f: () => Promise<null>) => f;\nexport default withAuth(async () => null);',
      errors: [{ messageId: 'page' }],
    },
    {
      filename: PAGE,
      code: 'import { withAuth } from \'./fake\';\nexport default withAuth(async () => null);',
      errors: [{ messageId: 'page' }],
    },
    { filename: ACTIONS, code: '\'use server\';\nexport async function save() {}', errors: [{ messageId: 'action' }] },
    { filename: ACTIONS, code: '\'use server\';\nexport const save = async () => {};', errors: [{ messageId: 'action' }] },
    { filename: ACTIONS, code: `'use server';\n${IMPORT}export let save = withAuth(async () => null);`, errors: [{ messageId: 'action' }] },
    { filename: ACTIONS, code: '\'use server\';\nconst save = async () => {};\nexport { save };', errors: [{ messageId: 'action' }] },
    { filename: ACTIONS, code: '\'use server\';\nexport * from \'./other\';', errors: [{ messageId: 'action' }] },
    { filename: ACTIONS, code: '\'use server\';\nexport default async function save() {}', errors: [{ messageId: 'action' }] },
    {
      filename: OTHER,
      code: 'export function Form() {\n  async function save() {\n    \'use server\';\n  }\n  return save;\n}',
      errors: [{ messageId: 'inline' }],
    },
    { filename: OTHER, code: 'export const save = async () => {\n  \'use server\';\n};', errors: [{ messageId: 'inline' }] },
  ],
});
