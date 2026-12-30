import { definePreview } from '@storybook/nextjs-vite';
import '../app/globals.css';
import addonA11y from '@storybook/addon-a11y';

/** テストのときは vitest.config.ts から、ライトかダークかが渡される */
declare const __STORYBOOK_THEME__: string | undefined;
const testTheme = typeof __STORYBOOK_THEME__ === 'string' ? __STORYBOOK_THEME__ : undefined;

/** アプリと同じく <meta name="color-scheme"> でテーマを切り替える */
const applyTheme = (theme: string) => {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
    ?? document.head.appendChild(Object.assign(document.createElement('meta'), { name: 'color-scheme' }));
  meta.content = theme;
};

export default definePreview({
  globalTypes: {
    theme: {
      description: 'テーマ',
      toolbar: {
        title: 'テーマ',
        icon: 'mirror',
        items: [
          { value: 'light dark', title: 'システムに合わせる' },
          { value: 'light', title: 'ライト' },
          { value: 'dark', title: 'ダーク' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: testTheme ?? 'light dark' },
  decorators: [
    (Story, context) => {
      applyTheme(String(context.globals.theme ?? 'light dark'));
      return Story();
    },
  ],
  parameters: {
    layout: 'padded',
    nextjs: { appDirectory: true },
    /** アクセシビリティの問題があれば、テストを失敗させる */
    a11y: { test: 'error' },
  },
  addons: [addonA11y()],
});
