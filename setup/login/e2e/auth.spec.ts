import { expect, test } from '@playwright/test';
import { PATHS } from '../app/_lib/paths';
import { signInAs } from './fixtures/session';

test.skip(process.env.E2E_TARGET === 'mock', 'モックにはセッションがない');

test('ログインしていなければ、ログインへ移る', async ({ page }) => {
  await page.goto(PATHS.home);
  await expect(page).toHaveURL(PATHS.login);
});

test('ログインした人はホームを開け、ログアウトできる', async ({ page, context, baseURL }) => {
  await signInAs(context, 'e2e-user', baseURL!);
  await page.goto(PATHS.home);
  await expect(page.getByTestId('uid')).toHaveText('e2e-user');
  await page.getByRole('button', { name: 'ログアウト' }).click();
  await expect(page).toHaveURL(PATHS.lp);
});
