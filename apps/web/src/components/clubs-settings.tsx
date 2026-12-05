'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { Card, inputCls } from '@/components/ui';
import { ClubLogo, UploadLogoButton } from '@/components/club-logo';

interface ClubRow {
  id: string;
  name: string;
  logoUrl: string | null;
}

const PAGE = 25;
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const btn = 'shrink-0 rounded border border-club-300 px-2 py-0.5 text-xs font-semibold text-club-700 hover:bg-club-50 disabled:opacity-50';

/** Správa súperov (registra klubov) v Nastaveniach: premenovanie, nahratie / zmena / odstránenie loga, pridanie a zmazanie klubu. */
export function ClubsSettingsCard({ onErr }: { onErr: (m: string | null) => void }) {
  const [clubs, setClubs] = useState<ClubRow[] | null>(null);
  const [q, setQ] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [page, setPage] = useState(1);
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await api<ClubRow[]>('/clubs');
      setClubs(list);
    } catch (e) {
      onErr(e instanceof Error ? e.message : 'Načítanie klubov zlyhalo');
    }
  }, [onErr]);
  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const nq = norm(q.trim());
    return (clubs ?? []).filter((c) => (!nq || norm(c.name).includes(nq)) && (!onlyMissing || !c.logoUrl));
  }, [clubs, q, onlyMissing]);
  const missing = (clubs ?? []).filter((c) => !c.logoUrl).length;
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PAGE, current * PAGE);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    onErr(null);
    try {
      await fn();
      await load();
    } catch (e) {
      onErr(e instanceof Error ? e.message : 'Operácia zlyhala');
    } finally {
      setBusy(false);
    }
  }
  const rename = (c: ClubRow) =>
    run(async () => {
      await api(`/clubs/${c.id}`, { method: 'PATCH', body: JSON.stringify({ name: editName }) });
      setEditId(null);
    });
  const removeLogo = (c: ClubRow) => {
    if (window.confirm(`Odstrániť logo klubu „${c.name}“ (aj z už vytvorených zápasov a turnajov)?`)) void run(() => api(`/clubs/${c.id}/logo`, { method: 'DELETE' }));
  };
  const removeClub = (c: ClubRow) => {
    if (window.confirm(`Zmazať klub „${c.name}“ z registra? Už vytvorené zápasy a turnaje ostanú.`)) void run(() => api(`/clubs/${c.id}`, { method: 'DELETE' }));
  };
  const addClub = () => {
    const name = newName.trim();
    if (!name) return;
    void run(async () => {
      await api('/clubs', { method: 'POST', body: JSON.stringify({ name }) });
      setNewName('');
      setQ(name);
    });
  };

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-club-800">Súperi (kluby)</h2>
        <span className="text-xs text-gray-500">
          {clubs ? `${clubs.length} klubov · bez loga ${missing}` : 'Načítavam…'}
        </span>
      </div>
      <p className="text-sm text-gray-600">
        Register klubov, z ktorého sa vyberajú súperi a mužstvá turnajov. Tu môžete kluby premenovať (názov sa zmení aj v už vytvorených zápasoch), doplniť alebo vymeniť logo a pridať nový klub.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          className={`${inputCls} max-w-xs`}
          placeholder="Hľadať klub…"
        />
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={onlyMissing}
            onChange={(e) => {
              setOnlyMissing(e.target.checked);
              setPage(1);
            }}
          />
          Len bez loga
        </label>
        <div className="ml-auto flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addClub()}
            className={`${inputCls} w-56`}
            placeholder="Nový klub"
          />
          <button type="button" onClick={addClub} disabled={busy || !newName.trim()} className="mt-1 border border-[#63707a] px-3 text-sm font-bold text-club-900 disabled:opacity-50">
            Pridať
          </button>
        </div>
      </div>

      <div className="divide-y divide-club-100 rounded-md border border-club-100">
        {shown.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
            <ClubLogo src={c.logoUrl} size={36} />
            {editId === c.id ? (
              <>
                <input
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void rename(c);
                    if (e.key === 'Escape') setEditId(null);
                  }}
                  className={`${inputCls} min-w-0 flex-1`}
                />
                <button type="button" className={btn} disabled={busy || !editName.trim()} onClick={() => void rename(c)}>
                  Uložiť
                </button>
                <button type="button" className={btn} onClick={() => setEditId(null)}>
                  Zrušiť
                </button>
              </>
            ) : (
              <>
                <span className="min-w-0 flex-1 truncate font-medium text-club-900">{c.name}</span>
                <button
                  type="button"
                  className={btn}
                  onClick={() => {
                    setEditId(c.id);
                    setEditName(c.name);
                  }}
                >
                  Premenovať
                </button>
                <UploadLogoButton name={c.name} label={c.logoUrl ? 'Zmeniť logo' : '+ Nahrať logo'} search={!c.logoUrl} onUploaded={() => void load()} />
                {c.logoUrl && (
                  <button type="button" className={btn} disabled={busy} onClick={() => removeLogo(c)}>
                    Odstrániť logo
                  </button>
                )}
                <button type="button" className="shrink-0 rounded border border-red-300 px-2 py-0.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50" disabled={busy} onClick={() => removeClub(c)}>
                  Zmazať
                </button>
              </>
            )}
          </div>
        ))}
        {clubs && shown.length === 0 && <p className="px-3 py-6 text-center text-sm text-gray-500">Žiadne kluby.</p>}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm text-gray-600">
          <span>
            Strana {current} z {pages} · {filtered.length} klubov
          </span>
          <span className="flex gap-2">
            <button type="button" className={btn} disabled={current <= 1} onClick={() => setPage(current - 1)}>
              ‹ Späť
            </button>
            <button type="button" className={btn} disabled={current >= pages} onClick={() => setPage(current + 1)}>
              Ďalej ›
            </button>
          </span>
        </div>
      )}
    </Card>
  );
}
