/** Čo si majú hráči priniesť na tréning (zaškrtáva tréner) a veľkosť lopty. */
export const TRAINING_ITEMS = ['INDOOR_SHOES', 'TURF_SHOES', 'CLEATS', 'WINTER_RUNNING_SHOES', 'JUMP_ROPE', 'BALL', 'WATER_BOTTLE'] as const;
export type TrainingItem = (typeof TRAINING_ITEMS)[number];

export const TRAINING_ITEM_LABELS_SK: Record<TrainingItem, string> = {
  INDOOR_SHOES: 'Halové tenisky',
  TURF_SHOES: 'Tarfy',
  CLEATS: 'Kopačky',
  WINTER_RUNNING_SHOES: 'Zimná obuv na beh',
  JUMP_ROPE: 'Švihadlo',
  BALL: 'Lopta',
  WATER_BOTTLE: 'Pitný režim (fľaša s vodou)',
};
export const TRAINING_ITEM_ICONS: Record<TrainingItem, string> = {
  INDOOR_SHOES: '👟',
  TURF_SHOES: '👟',
  CLEATS: '⚽',
  WINTER_RUNNING_SHOES: '🥾',
  JUMP_ROPE: '🪢',
  BALL: '⚽',
  WATER_BOTTLE: '💧',
};

/**
 * Veľkosť futbalovej lopty (číslo na lopte). Čím väčšie číslo, tým väčšia lopta; približné odporúčanie podľa veku.
 * 1 = mini (technická lopta na žonglovanie), 3 = najmenší hráči, 4 = mladší a starší žiaci, 5 = dorast a dospelí.
 */
export const BALL_SIZES = [1, 2, 3, 4, 5] as const;
export const BALL_SIZE_LABELS_SK: Record<number, string> = {
  1: 'č. 1 – mini (technická, žonglovanie)',
  2: 'č. 2 – mini',
  3: 'č. 3 – najmenší hráči (približne do 8 rokov)',
  4: 'č. 4 – približne 8 až 12 rokov',
  5: 'č. 5 – od približne 12 rokov a dospelí',
};

/** Texty pre zobrazenie: napr. ['Halové tenisky', 'Švihadlo', 'Lopta č. 4']. */
export function trainingItemTexts(items: readonly string[] | null | undefined, ballSize?: number | null): string[] {
  const set = new Set(items ?? []);
  return TRAINING_ITEMS.filter((i) => set.has(i)).map((i) =>
    i === 'BALL' && ballSize ? `${TRAINING_ITEM_LABELS_SK.BALL} č. ${ballSize}` : TRAINING_ITEM_LABELS_SK[i],
  );
}
