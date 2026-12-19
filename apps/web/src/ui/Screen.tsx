import type { ReactNode } from 'react';
import { cx } from './cx.ts';

/** Scrollable page body; `nav` leaves room for the bottom nav, `footer` pins one primary action. */
export function Screen(p: {
  children: ReactNode;
  nav?: boolean;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <>
      <main
        className={cx(
          'mx-auto w-full max-w-xl px-4 pt-4',
          p.nav ? 'pb-28' : p.footer ? 'pb-32' : 'pb-8',
          p.className,
        )}
      >
        {p.children}
      </main>
      {p.footer && (
        <div
          className={cx(
            'safe-bottom fixed inset-x-0 z-20 border-t border-line bg-bg',
            p.nav ? 'bottom-14' : 'bottom-0',
          )}
        >
          <div className="mx-auto max-w-xl px-4 py-3">{p.footer}</div>
        </div>
      )}
    </>
  );
}
