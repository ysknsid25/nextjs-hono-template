import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, it } from 'vitest';
import { requireBackend } from './require-backend';

Object.assign(RuleTester, { describe, it, itOnly: it.only });

const ruleTester = new RuleTester({ languageOptions: { parser: tseslint.parser } });

const ROUTE = '/repo/app/api/[...route]/route.ts';
const OTHER = '/repo/app/_lib/feed.ts';
const IMPORT = 'import { handler } from \'@/app/_lib/backend\';\n';

ruleTester.run('require-backend', requireBackend, {
  valid: [
    { filename: ROUTE, code: `${IMPORT}export const GET = handler;\nexport const POST = handler;` },
    { filename: ROUTE, code: 'import { handler as backend } from \'../../_lib/backend\';\nexport const GET = backend;' },
    { filename: ROUTE, code: 'import { staticHandler } from \'@/app/_lib/backend\';\nexport const dynamic = \'force-static\';\nexport const GET = staticHandler;' },
    {
      filename: ROUTE,
      code: `${IMPORT}export const dynamic = 'force-static';\nexport function generateStaticParams() { return []; }\nexport const GET = handler;`,
    },
    { filename: OTHER, code: 'export async function GET() { return new Response(); }' },
  ],
  invalid: [
    { filename: ROUTE, code: 'export async function GET() { return new Response(); }', errors: [{ messageId: 'route' }] },
    { filename: ROUTE, code: 'export const POST = async () => new Response();', errors: [{ messageId: 'route' }] },
    { filename: ROUTE, code: 'const handler = () => new Response();\nexport const GET = handler;', errors: [{ messageId: 'route' }] },
    { filename: ROUTE, code: 'import { handler } from \'./fake\';\nexport const GET = handler;', errors: [{ messageId: 'route' }] },
    { filename: ROUTE, code: `${IMPORT}export let GET = handler;`, errors: [{ messageId: 'route' }] },
    { filename: ROUTE, code: `${IMPORT}const GET = handler;\nexport { GET };`, errors: [{ messageId: 'route' }] },
    { filename: ROUTE, code: 'export * from \'./other\';', errors: [{ messageId: 'route' }] },
  ],
});
