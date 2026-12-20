import { Plus, Star, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { sumItems, type FoodItem } from '@repsutra/shared';
import { api } from '../../lib/api.ts';
import { fmtInt } from '../../lib/format.ts';
import { logMeal } from '../../lib/logs.ts';
import { queryClient, useFavourites, useRecentFoods } from '../../lib/queries.ts';
import { Button } from '../../ui/Button.tsx';
import { ListRow } from '../../ui/ListRow.tsx';
import { SegmentedControl } from '../../ui/SegmentedControl.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { toast } from '../../ui/Toast.tsx';
import { slotLabel } from '../today/Cards.tsx';

const blank = (): FoodItem => ({
  food: '',
  quantity: 1,
  unit: 'serving',
  kcal: 0,
  protein_g: 0,
  carbs_g: 0,
  fat_g: 0,
});
const input = 'h-12 w-full min-w-0 rounded-btn border border-line-strong bg-card px-2 text-body';

/** Editable estimate rows. Totals are always recomputed by code. */
export function ItemEditor({
  items,
  onChange,
}: {
  items: FoodItem[];
  onChange: (items: FoodItem[]) => void;
}) {
  const set = (i: number, patch: Partial<FoodItem>) =>
    onChange(items.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const num = (v: string) => Math.max(0, Number(v.replace(',', '.')) || 0);
  return (
    <ul className="flex flex-col gap-3">
      {items.map((it, i) => (
        <li key={i} className="rounded-card border border-line bg-card shadow-card p-2">
          <div className="mb-2 flex gap-2">
            <input
              aria-label="Food"
              placeholder="Food"
              className={input}
              value={it.food}
              onChange={(e) => set(i, { food: e.target.value })}
            />
            <button
              type="button"
              aria-label="Remove item"
              className="flex h-12 w-12 shrink-0 items-center justify-center text-muted"
              onClick={() => onChange(items.filter((_, k) => k !== i))}
            >
              <Trash2 size={20} strokeWidth={1.75} />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2 text-caption text-muted">
            <label>
              Qty
              <input
                inputMode="decimal"
                className={input}
                value={it.quantity}
                onChange={(e) => set(i, { quantity: num(e.target.value) })}
              />
            </label>
            <label>
              Unit
              <input
                className={input}
                value={it.unit}
                onChange={(e) => set(i, { unit: e.target.value })}
              />
            </label>
            <label>
              kcal
              <input
                inputMode="decimal"
                className={input}
                value={it.kcal}
                onChange={(e) => set(i, { kcal: num(e.target.value) })}
              />
            </label>
            <label>
              Protein g
              <input
                inputMode="decimal"
                className={input}
                value={it.protein_g}
                onChange={(e) => set(i, { protein_g: num(e.target.value) })}
              />
            </label>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function AddFoodSheet(p: {
  slot: string | null;
  date: Date;
  onClose: () => void;
  aiPanel?: (setItems: (i: FoodItem[], text: string) => void) => ReactNode;
}) {
  const [tab, setTab] = useState<'add' | 'recent' | 'favourites'>('add');
  const [items, setItems] = useState<FoodItem[]>([]);
  const [text, setText] = useState('');
  const [source, setSource] = useState<'manual' | 'ai_parsed' | 'favourite'>('manual');
  const recent = useRecentFoods();
  const favs = useFavourites();
  const t = sumItems(items);

  const close = () => {
    setItems([]);
    setText('');
    setTab('add');
    setSource('manual');
    p.onClose();
  };
  const save = async () => {
    const clean = items.filter((i) => i.food.trim());
    if (!clean.length || !p.slot) return;
    await logMeal({ slot: p.slot, items: clean, source, description: text, at: p.date });
    toast(`Logged ${fmtInt(sumItems(clean).kcal)} kcal`);
    close();
  };
  const favourite = async (it: FoodItem) => {
    try {
      await api('/favourites', {
        method: 'POST',
        body: {
          name: it.food,
          quantity: it.quantity,
          unit: it.unit,
          kcal: it.kcal,
          proteinG: it.protein_g,
          carbsG: it.carbs_g,
          fatG: it.fat_g,
        },
      });
      void queryClient.invalidateQueries({ queryKey: ['favourites'] });
      toast('Saved to favourites');
    } catch {
      toast('Needs a connection');
    }
  };

  return (
    <Sheet
      open={!!p.slot}
      onClose={close}
      title={p.slot ? `Add to ${slotLabel(p.slot).toLowerCase()}` : ''}
    >
      <div className="flex max-h-[75dvh] flex-col gap-3 overflow-y-auto">
        <SegmentedControl
          label="Add food from"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'add', label: 'Add' },
            { value: 'recent', label: 'Recent' },
            { value: 'favourites', label: 'Favourites' },
          ]}
        />
        {tab === 'add' && (
          <>
            {p.aiPanel?.((next, desc) => {
              setItems(next);
              setText(desc);
              setSource('ai_parsed');
            })}
            <ItemEditor items={items} onChange={setItems} />
            <Button variant="ghost" onClick={() => setItems([...items, blank()])}>
              <Plus size={20} strokeWidth={1.75} /> Add item manually
            </Button>
            {items.length > 0 && (
              <div className="flex items-center gap-2">
                <p className="num flex-1 text-body">
                  {fmtInt(t.kcal)} kcal · {Math.round(t.proteinG)} g protein{' '}
                  <span className="text-caption text-muted">est.</span>
                </p>
                {items.length === 1 && items[0]!.food && (
                  <button
                    type="button"
                    aria-label="Save as favourite"
                    className="flex h-12 w-12 items-center justify-center text-muted"
                    onClick={() => favourite(items[0]!)}
                  >
                    <Star size={20} strokeWidth={1.75} />
                  </button>
                )}
              </div>
            )}
            <Button full disabled={!items.some((i) => i.food.trim())} onClick={save}>
              Save
            </Button>
          </>
        )}
        {tab === 'recent' && (
          <ul className="divide-y divide-line">
            {(recent.data ?? []).map((it) => (
              <li key={it.food}>
                <ListRow
                  title={it.food}
                  subtitle={`${it.quantity} ${it.unit}`}
                  trailing={`${fmtInt(it.kcal)} kcal`}
                  onClick={() => {
                    setItems([...items, it]);
                    setTab('add');
                  }}
                />
              </li>
            ))}
            {!recent.data?.length && (
              <p className="py-6 text-center text-muted">Foods you log show up here.</p>
            )}
          </ul>
        )}
        {tab === 'favourites' && (
          <ul className="divide-y divide-line">
            {(favs.data ?? []).map((f) => (
              <li key={f.id}>
                <ListRow
                  title={f.name}
                  subtitle={f.quantity ? `${f.quantity} ${f.unit ?? ''}` : undefined}
                  trailing={`${fmtInt(f.kcal)} kcal`}
                  onClick={async () => {
                    await logMeal({
                      slot: p.slot!,
                      items: [
                        {
                          food: f.name,
                          quantity: f.quantity ?? 1,
                          unit: f.unit ?? 'serving',
                          kcal: f.kcal,
                          protein_g: f.proteinG,
                          carbs_g: f.carbsG,
                          fat_g: f.fatG,
                        },
                      ],
                      source: 'favourite',
                      at: p.date,
                    });
                    void api(`/favourites/${f.id}/use`, { method: 'POST' }).catch(() => {});
                    toast(`Logged ${f.name}`);
                    close();
                  }}
                />
              </li>
            ))}
            {!favs.data?.length && (
              <p className="py-6 text-center text-muted">
                Tap the star after adding a food to keep it here.
              </p>
            )}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
