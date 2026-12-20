import type { HTMLAttributes } from 'react';
import { cx } from './cx.ts';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      className={cx(
        'card-sheen rounded-card border border-line bg-card p-5 shadow-card',
        className,
      )}
    />
  );
}
