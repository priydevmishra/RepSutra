import { useMemo, useState } from 'react';
import { GROUP_MUSCLES, MUSCLE_GROUPS, type Exercise } from '@repsutra/shared';
import { cap } from '../../lib/format.ts';
import { ListRow } from '../../ui/ListRow.tsx';
import { Sheet } from '../../ui/Sheet.tsx';

/** Available exercises grouped by muscle, with a search box. */
export function ExercisePicker(p: {
  open: boolean;
  onClose: () => void;
  exercises: Exercise[];
  exclude: string[];
  onPick: (e: Exercise) => void;
}) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = p.exercises.filter(
      (e) => !p.exclude.includes(e.id) && (!term || e.name.toLowerCase().includes(term)),
    );
    return MUSCLE_GROUPS.map((g) => ({
      g,
      items: list
        .filter((e) => (GROUP_MUSCLES[g] ?? [g]).includes(e.primaryMuscles[0] ?? ''))
        .sort((a, b) => a.priority - b.priority),
    })).filter((x) => x.items.length);
  }, [p.exercises, p.exclude, q]);

  return (
    <Sheet open={p.open} onClose={p.onClose} title="Add exercise">
      <input
        type="search"
        aria-label="Search exercises"
        placeholder="Search"
        className="mb-3 h-12 w-full rounded-btn border border-line-strong bg-card px-3"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="max-h-[60dvh] overflow-y-auto">
        {groups.map(({ g, items }) => (
          <section key={g} className="mb-3">
            <h3 className="text-caption font-semibold text-muted">{cap(g)}</h3>
            <ul className="divide-y divide-line">
              {items.map((e) => (
                <li key={e.id}>
                  <ListRow title={e.name} subtitle={cap(e.kind)} onClick={() => p.onPick(e)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!groups.length && <p className="py-6 text-center text-muted">No exercises match.</p>}
      </div>
    </Sheet>
  );
}
