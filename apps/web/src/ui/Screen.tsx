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
          'mx-auto w-full max-w-xl px-4 pt-5',
          p.nav ? 'pb-32' : p.footer ? 'pb-36' : 'pb-10',
          p.className,
        )}
      >
        {p.children}
      </main>
      {p.footer && (
        <div
          className={cx(
            'safe-bottom glass fixed inset-x-0 z-20 border-t border-line',
            p.nav ? 'bottom-16' : 'bottom-0',
          )}
        >
          <div className="mx-auto max-w-xl px-4 py-3">{p.footer}</div>
        </div>
      )}
    </>
  );
}
