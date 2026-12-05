'use client';

import { useEffect, useState } from 'react';
import type { ThemeSeason } from '@fkknv/shared';
import { api } from '@/lib/api';

/** Aktuálna sezónna téma portálu (null = žiadna). Načíta sa raz po prihlásení; chyba = bez témy. */
export function useSeason(enabled: boolean): ThemeSeason | null {
  const [season, setSeason] = useState<ThemeSeason | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    api<{ season: ThemeSeason | null }>('/theme')
      .then((t) => alive && setSeason(t.season))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [enabled]);
  return season;
}
