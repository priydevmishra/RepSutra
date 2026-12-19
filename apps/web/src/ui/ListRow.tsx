import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from './cx.ts';

export function ListRow(p: {
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  leading?: ReactNode;
  chevron?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  const Tag = p.onClick ? 'button' : 'div';
  return (
    <Tag
      type={p.onClick ? 'button' : undefined}
      onClick={p.onClick}
      className={cx('flex min-h-14 w-full items-center gap-3 py-2 text-left', p.className)}
    >
      {p.leading}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body">{p.title}</span>
        {p.subtitle && <span className="block truncate text-caption text-muted">{p.subtitle}</span>}
      </span>
      {p.trailing !== undefined && (
        <span className="num shrink-0 text-body text-muted">{p.trailing}</span>
      )}
      {p.chevron && (
        <ChevronRight size={20} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden />
      )}
    </Tag>
  );
}
