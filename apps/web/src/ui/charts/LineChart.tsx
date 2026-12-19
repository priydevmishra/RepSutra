import { H, PAD, W, linear, ticks } from './scale.ts';

/** Points (x = time in ms) plus an optional smoothed line (e.g. 7-day average). */
export function LineChart(p: {
  points: { x: number; y: number }[];
  line?: { x: number; y: number }[];
  label: string;
  unit?: string;
}) {
  if (!p.points.length) return null;
  const xs = p.points.map((d) => d.x);
  const ys = [...p.points, ...(p.line ?? [])].map((d) => d.y);
  const lo = Math.floor(Math.min(...ys) - 1);
  const hi = Math.ceil(Math.max(...ys) + 1);
  const x = linear(Math.min(...xs), Math.max(...xs), PAD.l + 4, W - PAD.r - 4);
  const y = linear(lo, hi, H - PAD.b, PAD.t);
  const path = (d: { x: number; y: number }[]) =>
    d.map((pt, i) => `${i ? 'L' : 'M'}${x(pt.x).toFixed(1)},${y(pt.y).toFixed(1)}`).join('');
  const fmt = (ms: number) =>
    new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-muted" role="img" aria-label={p.label}>
      {ticks(lo, hi, 3).map((t) => (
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
      {p.line && p.line.length > 1 && (
        <path d={path(p.line)} fill="none" stroke="var(--accent)" strokeWidth="2" />
      )}
      {p.points.map((d) => (
        <circle key={d.x} cx={x(d.x)} cy={y(d.y)} r="3" fill="currentColor">
          <title>{`${fmt(d.x)}: ${d.y}${p.unit ?? ''}`}</title>
        </circle>
      ))}
      <text x={PAD.l} y={H - 4} fontSize="10" fill="currentColor">
        {fmt(Math.min(...xs))}
      </text>
      <text x={W - PAD.r} y={H - 4} fontSize="10" textAnchor="end" fill="currentColor">
        {fmt(Math.max(...xs))}
      </text>
    </svg>
  );
}
