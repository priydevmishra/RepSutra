import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx.ts';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const styles: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent',
  secondary: 'bg-surface text-fg border border-line',
  ghost: 'bg-transparent text-fg',
  danger: 'bg-transparent text-critical border border-line',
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
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] px-4 text-body font-semibold',
        'disabled:opacity-50 active:opacity-80',
        styles[variant],
        full && 'w-full',
        className,
      )}
    />
  );
}
