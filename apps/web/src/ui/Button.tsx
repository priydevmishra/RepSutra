import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx.ts';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const styles: Record<Variant, string> = {
  primary: 'btn-primary text-on-accent shadow-accent',
  secondary: 'bg-card text-fg border border-line-strong shadow-card',
  ghost: 'bg-transparent text-fg',
  danger: 'bg-card text-critical border border-line-strong',
};

export function Button({
  variant = 'primary',
  full,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; full?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'pressable inline-flex min-h-12 items-center justify-center gap-2 rounded-btn px-5 text-body font-semibold tracking-[-0.005em]',
        'disabled:pointer-events-none disabled:opacity-45',
        styles[variant],
        full && 'w-full min-h-[52px]',
        className,
      )}
    />
  );
}
