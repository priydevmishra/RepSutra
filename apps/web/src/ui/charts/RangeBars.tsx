import { H, PAD, W, linear } from './scale.ts';

/**
 * Sleep windows: one horizontal-time column per night, bar from bedtime to wake.
 * Times are minutes on an axis starting at 18:00 (so a night doesn't wrap).
 */
export function RangeBars(p: {
  nights: { label: string; startMin: number; endMin: number }[];
  targetBed?: number;
  targetWake?: number;
  label: string;
}) {
  const toAxis = (m: number) => (m < 18 * 60 ? m + 1440 : m) - 18 * 60; // 0 = 18:00, 1080 = 12:00 next day
  const vals = p.nights.flatMap((n) => [toAxis(n.startMin), toAxis(n.endMin)]);
  const lo = Math.max(
    0,
    Math.floor(
      (Math.min(...vals, p.targetBed !== undefined ? toAxis(p.targetBed) : 1e9) - 60) / 60,
    ) * 60,
  );
  const hi = Math.min(
    1080,
    Math.ceil(
      (Math.max(...vals, p.targetWake !== undefined ? toAxis(p.targetWake) : 0) + 60) / 60,
    ) * 60,
  );
  const y = linear(lo, hi, PAD.t, H - PAD.b);
  const band = (W - PAD.l - PAD.r) / Math.max(1, p.nights.length);
  const bw = Math.min(16, band * 0.6);
  const clock = (a: number) =>
    `${String(Math.floor(((a + 18 * 60) % 1440) / 60)).padStart(2, '0')}:00`;
  const hours = [] as number[];
  for (let t = lo; t <= hi; t += hi - lo > 600 ? 180 : 120) hours.push(t);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-muted" role="img" aria-label={p.label}>
      {hours.map((t) => (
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
            {clock(t)}
          </text>
        </g>
      ))}
      {[p.targetBed, p.targetWake].map((t, i) =>
        t === undefined ? null : (
          <line
            key={i}
            x1={PAD.l}
            x2={W - PAD.r}
            y1={y(toAxis(t))}
            y2={y(toAxis(t))}
            stroke="var(--accent)"
            strokeDasharray="4 3"
          />
        ),
      )}
      {p.nights.map((n, i) => {
        const x = PAD.l + band * i + (band - bw) / 2;
        const a = toAxis(n.startMin);
        const b = toAxis(n.endMin);
        return (
          <g key={i}>
            <rect
              x={x}
              y={y(a)}
              width={bw}
              height={Math.max(2, y(b) - y(a))}
              rx="3"
              fill="var(--accent)"
              opacity="0.85"
            />
            {p.nights.length <= 10 && (
              <text x={x + bw / 2} y={H - 6} fontSize="10" textAnchor="middle" fill="currentColor">
                {n.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
