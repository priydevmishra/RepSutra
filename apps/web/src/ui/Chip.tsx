import type { ReactNode } from 'react';
import { cx } from './cx.ts';

export function Chip(p: {
  selected?: boolean;
  onClick?: () => void;
  children: ReactNode;
  small?: boolean;
}) {
  const cls = cx(
    'inline-flex items-center rounded-full border px-3.5 text-caption font-semibold',
    p.small ? 'min-h-7 px-3' : 'min-h-10',
    p.selected
      ? 'border-accent/40 bg-accent-soft text-accent'
      : p.onClick
        ? 'border-line-strong bg-card text-fg'
        : 'border-line bg-surface text-muted',
  );
  if (!p.onClick) return <span className={cls}>{p.children}</span>;
  return (
    <button
      type="button"
      aria-pressed={!!p.selected}
      onClick={p.onClick}
      className={cx(cls, 'pressable min-h-12')}
    >
      {p.children}
    </button>
  );
}
