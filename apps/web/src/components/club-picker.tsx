'use client';

import { useRef, useState } from 'react';
import { apiUploadWithProgress } from '@/lib/api';
import { inputCls, labelCls } from '@/components/ui';

export interface ClubOption {
  id: string;
  name: string;
  logoUrl?: string | null;
}

/** Malé logo klubu; bez loga (alebo ak sa nenačíta) sa ukáže prázdny rámik. */
function ClubLogo({ src }: { src?: string | null }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return <span className="inline-block h-7 w-7 shrink-0 rounded border border-dashed border-gray-400" aria-hidden />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} className="h-7 w-7 shrink-0 rounded bg-white object-contain p-0.5" />
  );
}

/**
 * Výber zúčastnených mužstiev: register klubov (zaškrtávacie políčka + hľadanie), logo pri každom klube
 * a pridanie nového. Pri klube bez loga sa dá logo nahrať (PNG/JPG/WebP do 1,5 MB) — zapíše sa do registra klubov.
 */
export function ClubPicker({
  clubs,
  selected,
  onChange,
}: {
  clubs: ClubOption[];
  selected: string[];
  onChange: (names: string[]) => void;
}) {
  const [q, setQ] = useState('');
  const [newName, setNewName] = useState('');
  // čerstvo nahraté loga (podľa mena) — register v rodičovi sa nemusí znovu načítať
  const [uploaded, setUploaded] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const targetRef = useRef<string>('');
  const lc = q.trim().toLowerCase();
  // register + vybrané (aj čerstvo pridané, ktoré v registri ešte nie sú)
  const all = [...clubs.map((c) => c.name), ...selected.filter((s) => !clubs.some((c) => c.name === s))];
  const shown = all.filter((n) => !lc || n.toLowerCase().includes(lc));
  const logoOf = (name: string) => uploaded[name] ?? clubs.find((c) => c.name === name)?.logoUrl ?? null;

  function toggle(name: string) {
    onChange(selected.includes(name) ? selected.filter((x) => x !== name) : [...selected, name]);
  }
  function addNew() {
    const n = newName.trim();
    if (!n) return;
    const existing = all.find((x) => x.toLowerCase() === n.toLowerCase());
    const name = existing ?? n;
    if (!selected.includes(name)) onChange([...selected, name]);
    setNewName('');
  }
  function pickLogo(name: string) {
    targetRef.current = name;
    fileRef.current?.click();
  }
  async function onFile(file: File | undefined) {
    const name = targetRef.current;
    if (fileRef.current) fileRef.current.value = '';
    if (!file || !name) return;
    setError(null);
    if (file.size > 1_500_000) {
      setError('Logo je príliš veľké (max 1,5 MB).');
      return;
    }
    setBusy(name);
    try {
      const club = await apiUploadWithProgress<{ logoUrl: string | null }>('/clubs/logo', file, undefined, { name }).promise;
      if (club.logoUrl) setUploaded((u) => ({ ...u, [name]: club.logoUrl! }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nahratie loga zlyhalo');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      <label className={labelCls}>Zúčastnené mužstvá ({selected.length})</label>
      <input value={q} onChange={(e) => setQ(e.target.value)} className={inputCls} placeholder="Hľadať v registri klubov…" />
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      <div className="max-h-72 space-y-1 overflow-y-auto rounded-md border border-gray-200 p-2">
        {shown.map((n) => {
          const logo = logoOf(n);
          return (
            <div key={n} className="flex items-center gap-2 text-sm text-gray-700">
              <label className="flex min-w-0 flex-1 items-center gap-2">
                <input type="checkbox" checked={selected.includes(n)} onChange={() => toggle(n)} />
                <ClubLogo src={logo} />
                <span className="truncate">{n}</span>
              </label>
              {!logo && (
                <button
                  type="button"
                  onClick={() => pickLogo(n)}
                  disabled={busy === n}
                  className="shrink-0 rounded border border-club-300 px-2 py-0.5 text-xs font-semibold text-club-700 hover:bg-club-50 disabled:opacity-50"
                >
                  {busy === n ? 'Nahrávam…' : '+ Nahrať logo'}
                </button>
              )}
            </div>
          );
        })}
        {shown.length === 0 && <p className="text-sm text-gray-400">Žiadne mužstvá.</p>}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addNew();
            }
          }}
          className={inputCls}
          placeholder="Pridať nové mužstvo"
        />
        <button type="button" onClick={addNew} className="mt-1 border border-[#63707a] px-3 text-sm font-bold text-club-900">
          Pridať
        </button>
      </div>
    </div>
  );
}
