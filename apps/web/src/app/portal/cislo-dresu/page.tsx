'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Button, Card, ErrorText } from '@/components/ui';

interface Kid {
  id: string;
  firstName: string;
  jerseyNumber: number | null;
  teams: Array<{ id: string; name: string }>;
}

/** Číslo dresu dieťaťa — rodič (alebo hráč) ho zadá, potvrdí a po kontrole duplicity sa zapíše k členovi. */
export default function JerseyNumberPage() {
  const [kids, setKids] = useState<Kid[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Kid[]>('/members/my-jerseys').then(setKids).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-club-900">Číslo dresu</h1>
      <p className="text-sm text-gray-500">
        Napíšte nám, aké číslo dresu má vaše dieťa. Číslo automaticky preveríme, aby sa v družstve neopakovalo, a po vašom potvrdení ho
        zapíšeme k hráčovi. Zobrazí sa na jeho karte na webe klubu.
      </p>
      <ErrorText>{error}</ErrorText>
      {kids && kids.length === 0 && <p className="text-sm text-gray-500">Nenašli sme žiadneho hráča.</p>}
      {kids?.map((k) => <KidCard key={k.id} kid={k} onSaved={load} />)}
    </div>
  );
}

function KidCard({ kid, onSaved }: { kid: Kid; onSaved: () => void }) {
  const [value, setValue] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const n = value.trim() === '' ? NaN : Number(value);
  const valid = Number.isInteger(n) && n >= 0 && n <= 99;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api(`/members/my-jerseys/${kid.id}`, { method: 'PUT', body: JSON.stringify({ jerseyNumber: n }) });
      setDone(true);
      setConfirming(false);
      setValue('');
      onSaved();
    } catch (e) {
      setConfirming(false);
      setError(e instanceof Error ? e.message : 'Uloženie zlyhalo');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className="font-semibold text-club-800">
        {kid.firstName}
        {kid.teams.length > 0 && <span className="font-normal text-gray-500"> · {kid.teams.map((t) => t.name).join(', ')}</span>}
      </h2>
      <p className="mt-1 text-sm text-gray-500">
        Aktuálne číslo dresu: <b className="text-club-900">{kid.jerseyNumber ?? 'nezadané'}</b>
      </p>
      {done && !error && <p className="mt-2 rounded border-l-4 border-[var(--lime)] bg-club-50 p-2 text-sm">Ďakujeme, číslo sme skontrolovali a zapísali.</p>}
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-sm text-gray-500">
          {kid.jerseyNumber == null ? 'Aké číslo dresu má vaše dieťa?' : 'Zmeniť číslo dresu'}
          <input
            type="number"
            min={0}
            max={99}
            step={1}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setConfirming(false);
              setDone(false);
            }}
            placeholder="napr. 7"
            className="mt-1 block w-28 rounded border border-club-100 bg-transparent px-3 py-2 text-lg font-semibold text-club-900"
          />
        </label>
        {!confirming && (
          <Button type="button" disabled={!valid} onClick={() => setConfirming(true)}>
            Pokračovať
          </Button>
        )}
      </div>
      {confirming && (
        <div className="mt-3 rounded border-l-4 border-yellow-400 bg-club-50 p-3 text-sm">
          <p>
            Potvrdzujete, že <b>{kid.firstName}</b> má číslo dresu <b>{n}</b>? Preveríme, či ho v družstve nemá niekto iný.
          </p>
          <div className="mt-2 flex gap-2">
            <Button type="button" onClick={save} disabled={busy}>
              {busy ? 'Kontrolujem…' : `Áno, číslo ${n}`}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>
              Zmeniť
            </Button>
          </div>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </Card>
  );
}
