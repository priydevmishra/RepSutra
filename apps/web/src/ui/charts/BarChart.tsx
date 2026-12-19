import { H, PAD, W, linear, ticks } from './scale.ts';

/** Vertical bars; optional second series drawn as a thin muted bar (e.g. previous week). */
export function BarChart(p: {
  labels: string[];
  values: number[];
  previous?: number[];
  label: string;
  unit?: string;
}) {
  const max = Math.max(1, ...p.values, ...(p.previous ?? []));
  const y = linear(0, max, H - PAD.b, PAD.t);
  const band = (W - PAD.l - PAD.r) / Math.max(1, p.values.length);
  const bw = Math.min(28, band * 0.6);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-muted" role="img" aria-label={p.label}>
      {ticks(0, max, 3).map((t) => (
        <g key={t}>
          <line
            x1={PAD.l}
            x2={W - PAD.r}
            y1={y(t)}
            y2={y(t)}
            stroke="currentColor"
            strokeOpacity="0.2"
          />
          <text x={PAD.l - 4} y={y(t) + 4} fontSize="10" textAnchor="end" fill="currentColor">
            {t}
          </text>
        </g>
      ))}
      {p.values.map((v, i) => {
        const x = PAD.l + band * i + (band - bw) / 2;
        const prev = p.previous?.[i];
        return (
          <g key={i}>
            {prev !== undefined && (
              <rect
                x={x - 3}
                y={y(prev)}
                width={3}
                height={H - PAD.b - y(prev)}
                fill="currentColor"
                opacity="0.35"
              />
            )}
            <rect
              x={x}
              y={y(v)}
              width={bw}
              height={Math.max(0, H - PAD.b - y(v))}
              rx="3"
              fill="var(--accent)"
            >
              <title>{`${p.labels[i]}: ${v}${p.unit ?? ''}`}</title>
            </rect>
            <text x={x + bw / 2} y={H - 6} fontSize="10" textAnchor="middle" fill="currentColor">
              {p.labels[i]}
            </text>
          </g>
        );
      })}
      <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="currentColor" />
    </svg>
  );
}
