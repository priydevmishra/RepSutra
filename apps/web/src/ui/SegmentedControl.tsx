import { cx } from './cx.ts';

export function SegmentedControl<T extends string>(p: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={p.label}
      className="flex gap-1 rounded-btn border border-line bg-surface p-1"
    >
      {p.options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={o.value === p.value}
          onClick={() => p.onChange(o.value)}
          className={cx(
            'min-h-10 flex-1 whitespace-nowrap rounded-inner px-1.5 text-caption font-semibold transition-colors duration-150',
            o.value === p.value ? 'bg-card text-fg shadow-raised' : 'text-muted hover:text-fg',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
