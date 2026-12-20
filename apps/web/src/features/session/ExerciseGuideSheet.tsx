import { AlertTriangle } from 'lucide-react';
import type { Exercise, TemplateExercise } from '@repsutra/shared';
import { Chip } from '../../ui/Chip.tsx';
import { SegmentedControl } from '../../ui/SegmentedControl.tsx';
import { Sheet } from '../../ui/Sheet.tsx';
import { ExerciseDemo } from '../workout/ExerciseDemo.tsx';
import { guideFor, UI, type Lang } from './guide.ts';
import { loadFor, REGION_LABEL } from './muscles.ts';
import { useGuideLang } from './lang.ts';

export type GuideItem = { exercise: Exercise; slot?: TemplateExercise; equipment: string };

/** Exercise demo: the 3D figure performing it, then steps and cues in English or Hindi. */
export function ExerciseGuideSheet({
  item,
  onClose,
}: {
  item: GuideItem | null;
  onClose: () => void;
}) {
  const [lang, setLang] = useGuideLang();
  const ex = item?.exercise;
  return (
    <Sheet open={!!item} onClose={onClose} title={ex?.name}>
      {item && ex && <Body item={item} lang={lang} setLang={setLang} />}
    </Sheet>
  );
}

function Body({
  item,
  lang,
  setLang,
}: {
  item: GuideItem;
  lang: Lang;
  setLang: (l: Lang) => void;
}) {
  const { exercise: ex, slot } = item;
  const g = guideFor(ex.id, lang, ex.instructions);
  const t = UI[lang];
  const load = loadFor(ex.id, ex.primaryMuscles, ex.secondaryMuscles);
  return (
    <div className="flex flex-col gap-4">
      <div className="stage relative aspect-square w-full overflow-hidden rounded-card border border-line">
        <ExerciseDemo
          exerciseId={ex.id}
          frames={ex.mediaFrames}
          muscle={ex.primaryMuscles[0]}
          name={ex.name}
          primary={ex.primaryMuscles}
          secondary={ex.secondaryMuscles}
          interactive
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {slot && (
          <Chip small>
            <span className="num">
              {slot.sets} ×{' '}
              {slot.repsMin === slot.repsMax ? slot.repsMin : `${slot.repsMin}–${slot.repsMax}`}
              {slot.isTimed ? 's' : ''}
            </span>
          </Chip>
        )}
        <span className="text-caption text-muted">{item.equipment}</span>
      </div>

      <SegmentedControl
        label="Language"
        value={lang}
        onChange={setLang}
        options={[
          { value: 'en', label: 'English' },
          { value: 'hi', label: 'हिंदी' },
        ]}
      />

      {load.main.length > 0 && (
        <section lang={lang} className="rounded-card border border-line bg-surface/60 p-4">
          <h3 className="mb-1 text-overline font-semibold uppercase text-muted">{t.strain}</h3>
          <p className="mb-3 text-caption text-muted">{t.legend}</p>
          <div className="flex flex-col gap-2.5">
            {(
              [
                [t.main, load.main, 'bg-[#b3121b]'],
                [t.help, load.help, 'bg-[#ef6a3c]'],
              ] as const
            ).map(
              ([label, regions, dot]) =>
                regions.length > 0 && (
                  <div key={label} className="flex items-start gap-2.5">
                    <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${dot}`} aria-hidden />
                    <p className="text-body">
                      <span className="font-semibold">{label}: </span>
                      {regions.map((r) => REGION_LABEL[r][lang]).join(', ')}
                    </p>
                  </div>
                ),
            )}
          </div>
        </section>
      )}

      <section lang={lang}>
        <h3 className="mb-3 text-overline font-semibold uppercase text-muted">{t.how}</h3>
        {!g.translated && <p className="mb-2 text-caption text-muted">{t.noHindi}</p>}
        <ol className="flex flex-col gap-3">
          {g.steps.map((s, i) => (
            <li key={i} className="flex gap-3 text-body">
              <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-caption font-semibold text-accent">
                {i + 1}
              </span>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      <section lang={lang} className="rounded-card border border-line bg-surface/60 p-4">
        <h3 className="mb-3 text-overline font-semibold uppercase text-muted">{t.watch}</h3>
        <ul className="flex flex-col gap-2.5">
          {g.cues.map((c, i) => (
            <li key={i} className="flex gap-2.5 text-body">
              <AlertTriangle
                size={18}
                strokeWidth={1.75}
                className="mt-0.5 shrink-0 text-warn"
                aria-hidden
              />
              <span>{c}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
