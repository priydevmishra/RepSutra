import { Button } from './Button.tsx';

export function EmptyState(p: { text: string; action?: string; onAction?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-12 text-center">
      <p className="text-body text-muted">{p.text}</p>
      {p.action && (
        <Button variant="secondary" onClick={p.onAction}>
          {p.action}
        </Button>
      )}
    </div>
  );
}
