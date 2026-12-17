import type { CSSProperties } from 'react';
import { HOLIDAYS, isHolidayKey, type ThemeSeason } from '@fkknv/shared';

/** Farby hlavičky sviatku ako CSS premenné (použije ich globals.css / public.css cez [data-holiday]). */
export function holidayStyle(season: ThemeSeason | null): CSSProperties | undefined {
  if (!season || !isHolidayKey(season)) return undefined;
  const h = HOLIDAYS[season];
  return { '--hd-from': h.from, '--hd-to': h.to, '--hd-accent': h.accent, '--hd-border': h.border } as CSSProperties;
}
