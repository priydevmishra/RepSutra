import { create } from 'zustand';

interface ToastState {
  text: string | null;
  show: (text: string) => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** One toast at a time (no stacking), 2.5 s. */
export const useToast = create<ToastState>((set) => ({
  text: null,
  show: (text) => {
    clearTimeout(timer);
    set({ text });
    timer = setTimeout(() => set({ text: null }), 2500);
  },
}));

export const toast = (text: string) => useToast.getState().show(text);

export function ToastHost() {
  const text = useToast((s) => s.text);
  if (!text) return null;
  return (
    <div
      role="status"
      className="fade-in pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4"
    >
      <div className="rounded-[10px] bg-fg px-4 py-3 text-body text-bg">{text}</div>
    </div>
  );
}
