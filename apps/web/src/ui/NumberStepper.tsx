import { Minus, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/** − value +, long-press repeats, the value can be typed directly. */
export function NumberStepper(p: {
  value: number;
  onChange: (v: number) => void;
  step: number;
  min?: number;
  max?: number;
  unit?: string;
  label: string;
}) {
  const { min = 0, max = 999 } = p;
  const [text, setText] = useState(String(p.value));
  const valueRef = useRef(p.value);
  valueRef.current = p.value;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setText(fmt(p.value)), [p.value]);

  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  const bump = (dir: 1 | -1) => {
    valueRef.current = clamp(valueRef.current + dir * p.step);
    p.onChange(valueRef.current);
  };

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const start = (dir: 1 | -1) => {
    bump(dir);
    const repeat = (delay: number) => {
      timer.current = setTimeout(() => {
        bump(dir);
        repeat(Math.max(60, delay * 0.8));
      }, delay);
    };
    repeat(400);
  };
  useEffect(() => stop, []);

  const btn =
    'flex h-12 w-12 shrink-0 items-center justify-center rounded-btn bg-surface text-fg active:opacity-70';
  return (
    <div className="flex items-center gap-1" role="group" aria-label={p.label}>
      <button
        type="button"
        className={btn}
        aria-label={`Decrease ${p.label}`}
        onPointerDown={() => start(-1)}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && bump(-1)}
      >
        <Minus size={20} strokeWidth={1.75} />
      </button>
      <input
        aria-label={p.label}
        inputMode="decimal"
        className="num h-12 w-16 min-w-0 rounded-btn border border-line-strong bg-card text-center text-title font-semibold"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={() => {
          const n = Number(text.replace(',', '.'));
          if (Number.isFinite(n)) p.onChange(clamp(n));
          else setText(fmt(p.value));
        }}
      />
      <button
        type="button"
        className={btn}
        aria-label={`Increase ${p.label}`}
        onPointerDown={() => start(1)}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && bump(1)}
      >
        <Plus size={20} strokeWidth={1.75} />
      </button>
      {p.unit && <span className="ml-1 text-caption text-muted">{p.unit}</span>}
    </div>
  );
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, ''));
