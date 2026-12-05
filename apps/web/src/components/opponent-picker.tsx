'use client';

import { useState } from 'react';
import { ClubLogo, UploadLogoButton } from '@/components/club-logo';
import { inputCls, labelCls } from '@/components/ui';

export interface OpponentClub {
  id: string;
  name: string;
  logoUrl?: string | null;
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Výber súpera zápasu: pole s hľadaním v registri klubov, logo pri každom návrhu a pri vybranom súperovi.
 * Pri klube bez loga sa dá logo hneď nahrať (rovnako ako pri turnajoch).
 */
export function OpponentPicker({ clubs, value, onChange, label = 'Súper' }: { clubs: OpponentClub[]; value: string; onChange: (name: string) => void; label?: string }) {
  // čerstvo nahraté loga (podľa mena)
  const [uploaded, setUploaded] = useState<Record<string, string>>({});
  const logoOf = (name: string) => uploaded[name] ?? clubs.find((c) => c.name.toLowerCase() === name.trim().toLowerCase())?.logoUrl ?? null;
  const q = norm(value.trim());
  const list = clubs.filter((c) => norm(c.name).includes(q) && c.name !== value).slice(0, 60);
  const current = value.trim();

  return (
    <div>
      <label className={labelCls}>{label}</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} placeholder="Hľadať v registri klubov alebo napísať názov…" />
      {current && (
        <div className="mt-1 flex items-center gap-2 rounded-md bg-club-50 px-2 py-1 text-sm text-club-900">
          <ClubLogo src={logoOf(current)} size={32} />
          <span className="min-w-0 flex-1 truncate font-medium">{current}</span>
          {!logoOf(current) && <UploadLogoButton name={current} onUploaded={(u) => setUploaded((m) => ({ ...m, [current]: u }))} />}
        </div>
      )}
      {list.length > 0 && (
        <div className="mt-1 max-h-56 overflow-y-auto rounded-md border border-gray-200 p-1">
          {list.map((c) => {
            const logo = uploaded[c.name] ?? c.logoUrl ?? null;
            return (
              <div key={c.id} className="flex items-center gap-1 rounded hover:bg-club-50">
                <button type="button" onClick={() => onChange(c.name)} className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1 text-left text-sm text-gray-700">
                  <ClubLogo src={logo} />
                  <span className="truncate">{c.name}</span>
                </button>
                {!logo && <UploadLogoButton name={c.name} onUploaded={(u) => setUploaded((m) => ({ ...m, [c.name]: u }))} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
