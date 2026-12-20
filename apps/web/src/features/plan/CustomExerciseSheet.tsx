import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { MUSCLE_GROUPS } from '@repsutra/shared';
import { api } from '../../lib/api.ts';
import { cap } from '../../lib/format.ts';
import { queryClient, useEquipment } from '../../lib/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { toast } from '../../ui/Toast.tsx';

const KINDS = ['compound', 'isolation', 'core', 'cardio'] as const;

export function CustomExerciseSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<(typeof KINDS)[number]>('isolation');
  const [muscle, setMuscle] = useState<string>('chest');
  const [equipment, setEquipment] = useState<string[]>([]);
  const eq = useEquipment();

  const create = useMutation({
    mutationFn: () =>
      api('/exercises', {
        method: 'POST',
        body: { name: name.trim(), kind, primaryMuscles: [muscle], equipmentIds: equipment },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['exercises'] });
      toast('Exercise added');
      setName('');
      setEquipment([]);
      onClose();
    },
    onError: (e) => toast((e as Error).message),
  });

  return (
    <Sheet open={open} onClose={onClose} title="Custom exercise">
      <div className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto">
        <input
          aria-label="Exercise name"
          placeholder="Name"
          className="h-12 w-full rounded-btn border border-line-strong bg-card px-3"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <Chip key={k} selected={kind === k} onClick={() => setKind(k)}>
              {cap(k)}
            </Chip>
          ))}
        </div>
        <div>
          <p className="mb-1 text-caption text-muted">Main muscle</p>
          <div className="flex flex-wrap gap-2">
            {MUSCLE_GROUPS.map((m) => (
              <Chip key={m} selected={muscle === m} onClick={() => setMuscle(m)}>
                {cap(m)}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1 text-caption text-muted">Equipment needed (none = always available)</p>
          <div className="flex flex-wrap gap-2">
            {(eq.data ?? []).map((e) => (
              <Chip
                key={e.id}
                selected={equipment.includes(e.id)}
                onClick={() =>
                  setEquipment((x) =>
                    x.includes(e.id) ? x.filter((y) => y !== e.id) : [...x, e.id].slice(0, 5),
                  )
                }
              >
                {e.name}
              </Chip>
            ))}
          </div>
        </div>
        <Button
          full
          disabled={name.trim().length < 2 || create.isPending}
          onClick={() => create.mutate()}
        >
          Save exercise
        </Button>
      </div>
    </Sheet>
  );
}
