import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, it } from 'vitest';
import { requireBrand } from './require-brand';

Object.assign(RuleTester, { describe, it, itOnly: it.only });

const ruleTester = new RuleTester({ languageOptions: { parser: tseslint.parser } });

const IMPORT = 'import * as v from \'valibot\';\n';

ruleTester.run('require-brand', requireBrand, {
  valid: [
    { code: `${IMPORT}export const id = v.pipe(v.string(), v.brand('Id'));` },
    { code: `${IMPORT}export const userId = v.pipe(id, v.nonEmpty(), v.brand('UserId'));` },
    { code: `${IMPORT}const internal = v.string();\nexport const name = v.pipe(internal, v.brand('Name'));` },
  ],
  invalid: [
    { code: `${IMPORT}export const id = v.string();`, errors: [{ messageId: 'brand' }] },
    { code: `${IMPORT}export const id = v.pipe(v.string(), v.nonEmpty());`, errors: [{ messageId: 'brand' }] },
    { code: `${IMPORT}export const id = v.pipe(v.string(), v.brand('Id'), v.nonEmpty());`, errors: [{ messageId: 'brand' }] },
    { code: `${IMPORT}export let id = v.pipe(v.string(), v.brand('Id'));`, errors: [{ messageId: 'brand' }] },
    { code: `${IMPORT}export function id() { return v.string(); }`, errors: [{ messageId: 'brand' }] },
    { code: `${IMPORT}const id = v.string();\nexport { id };`, errors: [{ messageId: 'brand' }] },
    { code: `${IMPORT}export default v.pipe(v.string(), v.brand('Id'));`, errors: [{ messageId: 'brand' }] },
  ],
});
