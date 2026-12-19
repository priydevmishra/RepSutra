import type { ReactNode } from 'react';
import { useOnline } from '../lib/online.ts';

export function TopBar(p: { title: ReactNode; action?: ReactNode; leading?: ReactNode }) {
  const online = useOnline();
  return (
    <header className="safe-top sticky top-0 z-10 border-b border-line bg-bg">
      <div className="flex h-14 items-center gap-2 px-4">
        {p.leading}
        <h1 className="min-w-0 flex-1 truncate text-title font-semibold">{p.title}</h1>
        {!online && (
          <span className="flex items-center gap-1 text-caption text-muted" role="status">
            <span className="h-2 w-2 rounded-full bg-warn" aria-hidden />
            Offline
          </span>
        )}
        {p.action}
      </div>
    </header>
  );
}
