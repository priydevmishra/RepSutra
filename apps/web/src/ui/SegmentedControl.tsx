import { cx } from './cx.ts';

export function SegmentedControl<T extends string>(p: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={p.label} className="flex rounded-[10px] bg-surface p-1">
      {p.options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={o.value === p.value}
          onClick={() => p.onChange(o.value)}
          className={cx(
            'min-h-10 flex-1 rounded-[8px] px-2 text-caption font-semibold',
            o.value === p.value ? 'bg-bg text-fg border border-line' : 'text-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
