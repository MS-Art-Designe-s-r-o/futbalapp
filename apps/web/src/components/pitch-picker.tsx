'use client';

import { SURFACE_GROUPS, SURFACE_LABELS_SK, type SurfaceCode } from '@fkknv/shared';
import { SurfaceOptions } from '@/components/surface-options';
import { inputCls, labelCls } from '@/components/ui';

interface Pitch {
  id: string;
  name: string;
  surface: SurfaceCode;
}

/** Výber hracej plochy zo zoznamu z nastavení, alebo „Iné" = miesto a povrch textom. */
export function PitchPicker({
  pitches,
  pitchId,
  onPitch,
  location,
  onLocation,
  surface,
  onSurface,
  address,
  onAddress,
}: {
  pitches: Pitch[];
  pitchId: string;
  onPitch: (id: string) => void;
  location: string;
  onLocation: (v: string) => void;
  surface: string;
  onSurface: (v: string) => void;
  address: string;
  onAddress: (v: string) => void;
}) {
  const other = !pitchId;
  return (
    <>
      {pitches.length > 0 && (
        <div>
          <label className={labelCls}>Hracia plocha</label>
          <select value={pitchId} onChange={(e) => onPitch(e.target.value)} className={inputCls}>
            {SURFACE_GROUPS.map((g) => {
              const list = pitches.filter((p) => g.codes.includes(p.surface));
              return list.length === 0 ? null : (
                <optgroup key={g.label} label={g.label}>
                  {list.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {SURFACE_LABELS_SK[p.surface]}
                    </option>
                  ))}
                </optgroup>
              );
            })}
            <option value="">Iné miesto — vybrať povrch…</option>
          </select>
        </div>
      )}
      {other && (
        <>
          <div>
            <label className={labelCls}>Miesto</label>
            <input value={location} onChange={(e) => onLocation(e.target.value)} className={inputCls} placeholder="Ihrisko KNV" list="venue-list" />
          </div>
          <div>
            <label className={labelCls}>Povrch</label>
            <select value={surface} onChange={(e) => onSurface(e.target.value)} className={inputCls}>
              <option value="">—</option>
              <SurfaceOptions />
            </select>
          </div>
        </>
      )}
      <AddressField value={address} onChange={onAddress} />
    </>
  );
}

export function AddressField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className={labelCls}>Adresa (pre mapu)</label>
      <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={300} className={inputCls} placeholder="Agátová 1, 040 14 Košice" />
    </div>
  );
}

/** Doplňujúce informácie o turnaji pre rodičov: formát, popis a odkaz. */
export function TournamentInfoFields({
  format,
  onFormat,
  info,
  onInfo,
  url,
  onUrl,
}: {
  format: string;
  onFormat: (v: string) => void;
  info: string;
  onInfo: (v: string) => void;
  url: string;
  onUrl: (v: string) => void;
}) {
  return (
    <div className="space-y-3 rounded-md border border-gray-200 bg-gray-50 p-3">
      <p className="text-sm font-semibold text-club-900">Informácie pre rodičov</p>
      <div>
        <label className={labelCls}>Formát turnaja</label>
        <input value={format} onChange={(e) => onFormat(e.target.value)} maxLength={300} className={inputCls} placeholder="napr. 6 družstiev, každý s každým, 1 × 15 min" />
      </div>
      <div>
        <label className={labelCls}>Informácie o turnaji</label>
        <textarea value={info} onChange={(e) => onInfo(e.target.value)} maxLength={3000} rows={4} className={inputCls} placeholder="Zraz, program, čo so sebou, parkovanie, občerstvenie…" />
      </div>
      <div>
        <label className={labelCls}>Odkaz na turnaj</label>
        <input value={url} onChange={(e) => onUrl(e.target.value)} maxLength={500} type="url" className={inputCls} placeholder="https://…" />
      </div>
    </div>
  );
}
