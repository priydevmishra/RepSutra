import { useEffect, useState } from 'react';
import { cx } from './cx.ts';

/** Appears only after 300 ms so fast loads never flash a placeholder. */
export function Skeleton({ className, lines = 3 }: { className?: string; lines?: number }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 300);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div className={cx('flex flex-col gap-3', className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton h-16" />
      ))}
    </div>
  );
}
