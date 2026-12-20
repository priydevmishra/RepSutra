import { CalendarDays, Dumbbell, House, LineChart, Utensils } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { cx } from './cx.ts';

const tabs = [
  { href: '/', label: 'Today', Icon: House },
  { href: '/session', label: 'Session', Icon: Dumbbell },
  { href: '/plan', label: 'Plan', Icon: CalendarDays },
  { href: '/food', label: 'Food', Icon: Utensils },
  { href: '/progress', label: 'Progress', Icon: LineChart },
];

export function BottomNav() {
  const [loc] = useLocation();
  return (
    <nav
      className="safe-bottom glass fixed inset-x-0 bottom-0 z-20 border-t border-line"
      aria-label="Main"
    >
      <ul className="mx-auto flex max-w-xl px-2">
        {tabs.map(({ href, label, Icon }) => {
          const active = href === '/' ? loc === '/' : loc.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'group flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold tracking-[0.01em]',
                  active ? 'text-fg' : 'text-muted',
                )}
              >
                <span
                  className={cx(
                    'flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-150',
                    active ? 'bg-accent-soft text-accent' : 'group-active:bg-surface',
                  )}
                >
                  <Icon size={20} strokeWidth={active ? 2 : 1.75} aria-hidden />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
