'use client';

import {
  BALL_SIZES,
  BALL_SIZE_LABELS_SK,
  TRAINING_ITEMS,
  TRAINING_ITEM_ICONS,
  TRAINING_ITEM_LABELS_SK,
  trainingItemTexts,
  type TrainingItem,
} from '@fkknv/shared';
import { inputCls, labelCls } from '@/components/ui';

/** Polia tréningu: poznámka trénera, čo si priniesť (zaškrtávanie) a veľkosť lopty. */
export function TrainingNotesFields({
  notes,
  onNotes,
  items,
  onItems,
  ballSize,
  onBallSize,
}: {
  notes: string;
  onNotes: (v: string) => void;
  items: TrainingItem[];
  onItems: (v: TrainingItem[]) => void;
  ballSize: number | null;
  onBallSize: (v: number | null) => void;
}) {
  const toggle = (i: TrainingItem) => onItems(items.includes(i) ? items.filter((x) => x !== i) : [...items, i]);
  return (
    <div className="space-y-3 rounded-lg border border-club-100 p-3">
      <div>
        <span className={labelCls}>Čo si priniesť na tréning</span>
        <div className="mt-1 flex flex-wrap gap-2">
          {TRAINING_ITEMS.map((i) => {
            const on = items.includes(i);
            return (
              <button
                key={i}
                type="button"
                onClick={() => toggle(i)}
                aria-pressed={on}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold ${on ? 'border-[var(--lime)] bg-[var(--lime)] text-[#0d1718]' : 'border-club-100 text-gray-500 hover:bg-club-50'}`}
              >
                <span aria-hidden>{TRAINING_ITEM_ICONS[i]}</span>
                {on ? '✓ ' : ''}
                {TRAINING_ITEM_LABELS_SK[i]}
              </button>
            );
          })}
        </div>
        {items.includes('BALL') && (
          <label className="mt-2 block text-sm">
            <span className={labelCls}>Veľkosť lopty</span>
            <select className={inputCls} value={ballSize ?? ''} onChange={(e) => onBallSize(e.target.value ? Number(e.target.value) : null)}>
              <option value="">— nezadaná —</option>
              {BALL_SIZES.map((s) => (
                <option key={s} value={s}>
                  {BALL_SIZE_LABELS_SK[s]}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-gray-500">Číslo na lopte: čím väčšie číslo, tým väčšia lopta.</span>
          </label>
        )}
      </div>
      <label className="block text-sm">
        <span className={labelCls}>Poznámka trénera (zobrazí sa v kalendári)</span>
        <textarea
          className={inputCls}
          rows={2}
          maxLength={1000}
          value={notes}
          onChange={(e) => onNotes(e.target.value)}
          placeholder="napr. Prineste si švihadlo a fľašu s vodou"
        />
      </label>
    </div>
  );
}

/** Zobrazenie poznámky a vecí na tréning (kalendár, prehľad, detail). Nič nezobrazí, ak nie je čo. */
export function TrainingNotesView({
  notes,
  items,
  ballSize,
}: {
  notes?: string | null;
  items?: string[] | null;
  ballSize?: number | null;
}) {
  const texts = trainingItemTexts(items, ballSize);
  const icon = (t: string) => TRAINING_ITEM_ICONS[(TRAINING_ITEMS.find((i) => t.startsWith(TRAINING_ITEM_LABELS_SK[i])) ?? 'BALL') as TrainingItem];
  if (texts.length === 0 && !notes) return null;
  return (
    <span className="mt-1.5 block">
      {texts.length > 0 && (
        <span className="flex flex-wrap gap-1">
          {texts.map((t) => (
            <span key={t} className="inline-flex items-center gap-1 rounded-full border border-[#3a4a55] bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-club-900" title="Čo si priniesť na tréning">
              <span aria-hidden>{icon(t)}</span>
              {t}
            </span>
          ))}
        </span>
      )}
      {notes && (
        <span className="mt-1 block whitespace-pre-line rounded border-l-2 border-[var(--lime)] bg-white/5 px-2 py-1 text-xs text-club-900">
          <span aria-hidden>📝 </span>
          {notes}
        </span>
      )}
    </span>
  );
}
