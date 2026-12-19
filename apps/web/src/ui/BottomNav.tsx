import { CalendarDays, House, LineChart, Utensils } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { cx } from './cx.ts';

const tabs = [
  { href: '/', label: 'Today', Icon: House },
  { href: '/plan', label: 'Plan', Icon: CalendarDays },
  { href: '/food', label: 'Food', Icon: Utensils },
  { href: '/progress', label: 'Progress', Icon: LineChart },
];

export function BottomNav() {
  const [loc] = useLocation();
  return (
    <nav
      className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg"
      aria-label="Main"
    >
      <ul className="flex">
        {tabs.map(({ href, label, Icon }) => {
          const active = href === '/' ? loc === '/' : loc.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 text-caption',
                  active ? 'text-accent' : 'text-muted',
                )}
              >
                <Icon size={20} strokeWidth={1.75} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
