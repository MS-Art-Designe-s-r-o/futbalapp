'use client';

import { useEffect, useState } from 'react';
import { IMPLEMENTED_THEMES, THEME_LABELS_SK, THEME_MODES, type ThemeMode, type ThemeSeason } from '@fkknv/shared';
import { api } from '@/lib/api';
import { Card } from '@/components/ui';

/** Nastavenia → Sezónna téma portálu a aplikácie: automaticky podľa dátumu, konkrétna sezóna alebo vypnutá. */
export function SeasonalThemeCard({ onErr }: { onErr: (m: string | null) => void }) {
  const [mode, setMode] = useState<ThemeMode | null>(null);
  const [season, setSeason] = useState<ThemeSeason | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ mode: ThemeMode; season: ThemeSeason | null }>('/theme')
      .then((t) => {
        setMode(t.mode);
        setSeason(t.season);
      })
      .catch((e) => onErr(e instanceof Error ? e.message : 'Načítanie témy zlyhalo'));
  }, [onErr]);

  async function choose(next: ThemeMode) {
    setBusy(true);
    onErr(null);
    try {
      const t = await api<{ mode: ThemeMode; season: ThemeSeason | null }>('/theme', { method: 'PUT', body: JSON.stringify({ mode: next }) });
      setMode(t.mode);
      setSeason(t.season);
    } catch (e) {
      onErr(e instanceof Error ? e.message : 'Uloženie zlyhalo');
    } finally {
      setBusy(false);
    }
  }

  const ready = (m: ThemeMode) => m === 'AUTO' || m === 'OFF' || IMPLEMENTED_THEMES.includes(m as ThemeSeason);

  return (
    <Card className="space-y-3">
      <h2 className="font-semibold text-club-800">Sezónna téma</h2>
      <p className="text-sm text-gray-600">
        Vzhľad portálu a mobilnej aplikácie sa mení podľa ročného obdobia (napríklad jemný sneh a ľadové orámovanie v zime). Zmena sa prejaví po
        obnovení stránky, v aplikácii pri ďalšom otvorení.
      </p>
      <div className="space-y-1.5">
        {THEME_MODES.map((m) => (
          <label key={m} className={`flex items-center gap-2 text-sm ${ready(m) ? 'text-gray-700' : 'text-gray-400'}`}>
            <input type="radio" name="theme-mode" checked={mode === m} disabled={busy || !ready(m)} onChange={() => void choose(m)} />
            {THEME_LABELS_SK[m]}
            {!ready(m) && <span className="text-xs">(pripravujeme)</span>}
          </label>
        ))}
      </div>
      {mode && (
        <p className="text-xs text-gray-500">
          Teraz platí: <b className="text-club-800">{season ? THEME_LABELS_SK[season] : 'bez témy'}</b>
        </p>
      )}
    </Card>
  );
}
