import { useEffect, useRef, type ReactNode } from 'react';
import { pushBack } from '../lib/native.ts';

/** Bottom sheet on the native <dialog>. Escape / back button / backdrop tap close it. */
export function Sheet(p: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  label?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (p.open && !d.open) d.showModal?.();
    if (!p.open && d.open) d.close?.();
  }, [p.open]);
  const onClose = useRef(p.onClose);
  onClose.current = p.onClose;
  useEffect(() => (p.open ? pushBack(() => onClose.current()) : undefined), [p.open]);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={p.label ?? (typeof p.title === 'string' ? p.title : undefined)}
      onClose={p.onClose}
      onCancel={(e) => {
        e.preventDefault();
        p.onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) p.onClose();
      }}
    >
      {p.open && (
        <div className="safe-bottom mx-auto max-w-xl px-5 pb-5 pt-2.5">
          <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-line-strong" aria-hidden />
          {p.title && <h2 className="mb-4 text-section font-semibold">{p.title}</h2>}
          {p.children}
        </div>
      )}
    </dialog>
  );
}
