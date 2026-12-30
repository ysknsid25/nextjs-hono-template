import { defineConfig, devices } from '@playwright/test';
import { project } from './project.config';

/** e2e はモックと本番で同じシナリオを使い、アクセス先だけを切り替える */
const isMock = process.env.E2E_TARGET === 'mock';
const port = isMock ? 3001 : 3000;

/** テストの中と、テストが起動する Next.js の両方を Emulator につなぐ */
if (!isMock && project.emulator) Object.assign(process.env, project.emulator.env);

const appCommand = process.env.CI ? `npm run start -- -p ${port}` : `npx next dev -p ${port}`;

const nextServer = { name: 'Next.js', command: appCommand, url: `http://localhost:${port}`, reuseExistingServer: !process.env.CI };

const emulatorServer = {
  name: 'Emulator',
  command: 'npm run emulators',
  port: 4400,
  wait: { stdout: /All emulators ready/ },
  timeout: 120_000,
  /** 強制終了すると Emulator（Java）が残るので、Firebase CLI に後片付けさせる */
  gracefulShutdown: { signal: 'SIGINT' as const, timeout: 10_000 },
  reuseExistingServer: !process.env.CI,
};

export default defineConfig({
  testDir: './e2e',
  /** テストからアプリの層を通してデータを用意するため、サーバー専用の印（server-only）を外して読み込む */
  tsconfig: './e2e/tsconfig.json',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    locale: 'ja-JP',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: project.isolatedSpecs },
    { name: 'isolated', use: { ...devices['Desktop Chrome'] }, testMatch: project.isolatedSpecs },
  ],
  webServer: isMock
    ? { command: `PORT=${port} node mock/server.mjs`, url: `http://localhost:${port}`, reuseExistingServer: !process.env.CI }
    : project.emulator ? [emulatorServer, nextServer] : [nextServer],
});
