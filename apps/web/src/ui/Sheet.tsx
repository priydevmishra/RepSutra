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
        <div className="safe-bottom px-4 pb-4 pt-2">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" aria-hidden />
          {p.title && <h2 className="mb-3 text-title font-semibold">{p.title}</h2>}
          {p.children}
        </div>
      )}
    </dialog>
  );
}
