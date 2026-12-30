import type { ComponentProps } from 'react';

const VARIANTS = {
  primary: 'bg-primary text-primary-foreground hover:bg-primary-hover',
  outline: 'border border-input bg-background text-foreground hover:bg-muted',
} as const;

export type ButtonVariant = keyof typeof VARIANTS;

const BASE = 'inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-4 font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50';

type Props = ComponentProps<'button'> & { variant?: ButtonVariant };

/** アプリの共通のボタン */
export function Button({ variant = 'primary', type = 'button', className = '', ...props }: Props) {
  return <button type={type} className={`${BASE} ${VARIANTS[variant]} ${className}`} {...props} />;
}
