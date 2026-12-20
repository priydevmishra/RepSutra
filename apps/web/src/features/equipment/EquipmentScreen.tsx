import { ArrowLeft, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { useMutation } from '@tanstack/react-query';
import type { Gym } from '@repsutra/shared';
import { api } from '../../lib/api.ts';
import { activeGym, keys, queryClient, useGyms } from '../../lib/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Screen } from '../../ui/Screen.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { toast } from '../../ui/Toast.tsx';
import { TopBar } from '../../ui/TopBar.tsx';
import { EquipmentPicker } from './EquipmentPicker.tsx';

/** Manage gyms: pick which is active, edit its equipment, add another gym. */
export function EquipmentScreen() {
  const [, navigate] = useLocation();
  const gyms = useGyms();
  const [gymId, setGymId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');

  const current = gyms.data?.find((g) => g.id === gymId) ?? activeGym(gyms.data);
  useEffect(() => {
    if (current) {
      setGymId(current.id);
      setSelected(new Set(current.equipmentIds));
      setName(current.name);
    }
  }, [current?.id]);

  const save = useMutation({
    mutationFn: (g: { id?: string; name: string; equipmentIds: string[]; isActive: boolean }) =>
      g.id
        ? api<Gym>(`/gyms/${g.id}`, {
            method: 'PUT',
            body: { name: g.name, equipmentIds: g.equipmentIds, isActive: g.isActive },
          })
        : api<Gym>('/gyms', { method: 'POST', body: g }),
    onSuccess: async (g) => {
      setGymId(g.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.gyms }),
        queryClient.invalidateQueries({ queryKey: ['exercises'] }),
        queryClient.invalidateQueries({ queryKey: keys.today }),
        queryClient.invalidateQueries({ queryKey: ['plan'] }),
      ]);
      toast('Saved');
    },
    onError: (e) => toast((e as Error).message),
  });

  return (
    <>
      <TopBar
        title="Gyms and equipment"
        leading={
          <button
            type="button"
            aria-label="Back"
            className="-ml-3 flex h-12 w-12 items-center justify-center"
            onClick={() => (history.length > 1 ? history.back() : navigate('/settings'))}
          >
            <ArrowLeft size={20} strokeWidth={1.75} />
          </button>
        }
        action={
          <button
            type="button"
            aria-label="Add gym"
            className="flex h-12 w-12 items-center justify-center"
            onClick={() => setAdding(true)}
          >
            <Plus size={20} strokeWidth={1.75} />
          </button>
        }
      />
      <Screen
        footer={
          current && (
            <Button
              full
              disabled={save.isPending}
              onClick={() =>
                save.mutate({
                  id: current.id,
                  name: name.trim() || 'My gym',
                  equipmentIds: [...selected],
                  isActive: true,
                })
              }
            >
              {selected.size} selected · Save{current.isActive ? '' : ' and use this gym'}
            </Button>
          )
        }
      >
        {(gyms.data?.length ?? 0) > 1 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {gyms.data!.map((g) => (
              <Chip key={g.id} selected={g.id === current?.id} onClick={() => setGymId(g.id)}>
                {g.name}
                {g.isActive ? ' · active' : ''}
              </Chip>
            ))}
          </div>
        )}
        {current && (
          <label className="mb-4 block">
            <span className="mb-1 block text-caption text-muted">Gym name</span>
            <input
              className="h-12 w-full rounded-btn border border-line-strong bg-card px-3"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        <EquipmentPicker selected={selected} onChange={setSelected} />
      </Screen>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a gym">
        <input
          aria-label="Gym name"
          placeholder="Gym name"
          className="mb-4 h-12 w-full rounded-btn border border-line-strong bg-card px-3"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <Button
          full
          disabled={!newName.trim() || save.isPending}
          onClick={() => {
            save.mutate({ name: newName.trim(), equipmentIds: [], isActive: true });
            setAdding(false);
            setNewName('');
          }}
        >
          Add and use this gym
        </Button>
      </Sheet>
    </>
  );
}
