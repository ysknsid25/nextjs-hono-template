import preview from '../../../.storybook/preview';
import { Button } from './button';

const meta = preview.meta({
  title: 'Atoms/Button',
  component: Button,
  args: { children: '保存する', variant: 'primary' },
  argTypes: { variant: { control: 'inline-radio', options: ['primary', 'outline'] } },
});

export const Primary = meta.story({});
export const Outline = meta.story({ args: { variant: 'outline', children: 'キャンセル' } });
export const Disabled = meta.story({ args: { disabled: true } });
