'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { canManage, coachTeams, isStaff, useMe } from '@/lib/auth';
import { Button, Card, ErrorText, Modal } from '@/components/ui';

interface Item {
  id: string;
  title: string;
  description: string | null;
  foundPlace: string | null;
  storedWith: string | null;
  photoDataUrl: string | null;
  status: 'FOUND' | 'CLAIMED' | 'PICKED_UP';
  team: { id: string; name: string } | null;
  createdAt: string;
  pickedUpAt: string | null;
  createdByName: string | null;
  claimedByMe: boolean;
  claimsCount: number;
  canManage: boolean;
  claims: Array<{ name: string; note: string | null }>;
}
interface Team {
  id: string;
  name: string;
  isGoalkeeperGroup?: boolean;
}

const fmt = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`;
};

/** Zmenší fotku na max. 900 px (JPEG) — nálezy sa ukladajú ako malý data URL. */
async function shrinkImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('Fotku sa nepodarilo načítať'));
      i.src = url;
    });
    const scale = Math.min(1, 900 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.75);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function LostFoundPage() {
  const { me } = useMe();
  const manage = canManage(me);
  const [items, setItems] = useState<Item[] | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [filter, setFilter] = useState('ALL');
  const [adding, setAdding] = useState(false);
  const [claiming, setClaiming] = useState<Item | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Item[]>('/lost-found').then(setItems).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    if (manage) api<Team[]>('/seasons/teams').then(setTeams).catch(() => {});
  }, [manage]);

  const filterTeams = useMemo(() => {
    const m = new Map<string, string>();
    (items ?? []).forEach((i) => i.team && m.set(i.team.id, i.team.name));
    return [...m.entries()];
  }, [items]);

  const shown = (items ?? []).filter((i) => {
    if (filter === 'ALL') return true;
    if (filter === 'OPEN') return i.status !== 'PICKED_UP';
    return i.team?.id === filter;
  });

  async function act(path: string, method: 'POST' | 'DELETE', confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setError(null);
    try {
      await api(path, { method });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Akcia zlyhala');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-club-900">Straty a nálezy</h1>
        {manage && (
          <Button onClick={() => setAdding(true)} className="ml-auto">
            + Pridať nález
          </Button>
        )}
      </div>
      <p className="text-sm text-gray-500">
        Veci, ktoré ostali po tréningoch a zápasoch. Ak niečo patrí vášmu dieťaťu, kliknite „Je to naše“ a tréner sa vám ozve.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {[['ALL', 'Všetko'], ...filterTeams, ['OPEN', 'Ešte nevyzdvihnuté']].map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k!)}
            className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${filter === k ? 'border-[var(--lime)] bg-[var(--lime)] text-[#0d1718]' : 'border-club-100 text-gray-500 hover:bg-club-50'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <ErrorText>{error}</ErrorText>
      {items && shown.length === 0 && <Card className="text-sm text-gray-500">Zatiaľ tu nie sú žiadne veci.</Card>}
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(240px,1fr))]">
        {shown.map((i) => {
          const done = i.status === 'PICKED_UP';
          return (
            <div key={i.id} className={`overflow-hidden rounded-xl border border-club-100 bg-white ${done ? 'opacity-50' : ''}`}>
              <div className="flex h-36 items-center justify-center bg-club-50 text-5xl">
                {i.photoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={i.photoDataUrl} alt={i.title} className="h-full w-full object-cover" />
                ) : (
                  '🧺'
                )}
              </div>
              <div className="space-y-1.5 p-3">
                <b className="block text-lg leading-tight text-club-900">{i.title}</b>
                <div className="flex flex-wrap gap-1">
                  <span className="rounded bg-[var(--lime)] px-1.5 text-xs font-extrabold text-[#0d1718]">{i.team?.name ?? 'Celý klub'}</span>
                  {done ? (
                    <span className="rounded bg-gray-600 px-1.5 text-xs font-bold text-white">Vyzdvihnuté</span>
                  ) : i.status === 'CLAIMED' ? (
                    <span className="rounded bg-blue-600 px-1.5 text-xs font-bold text-white">Prihlásené ({i.claimsCount})</span>
                  ) : (
                    <span className="rounded bg-yellow-300 px-1.5 text-xs font-bold text-[#1b1500]">Nájdené</span>
                  )}
                </div>
                {i.description && <p className="text-sm text-gray-500">{i.description}</p>}
                <p className="text-xs text-gray-500">
                  {fmt(i.createdAt)}
                  {i.foundPlace ? ` · ${i.foundPlace}` : ''}
                  {i.storedWith ? ` · Uložené: ${i.storedWith}` : ''}
                </p>
                {i.canManage && i.claims.length > 0 && (
                  <ul className="rounded bg-club-50 p-2 text-xs text-club-800">
                    {i.claims.map((c, k) => (
                      <li key={k}>
                        <b>{c.name}</b>
                        {c.note ? `: ${c.note}` : ''}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  {!done && !i.canManage && (
                    <Button onClick={() => setClaiming(i)} disabled={i.claimedByMe}>
                      {i.claimedByMe ? 'Prihlásené ✓' : 'Je to naše'}
                    </Button>
                  )}
                  {!done && i.canManage && (
                    <Button variant="ghost" onClick={() => act(`/lost-found/${i.id}/picked-up`, 'POST')}>
                      Vyzdvihnuté
                    </Button>
                  )}
                  {i.canManage && (
                    <Button variant="danger" onClick={() => act(`/lost-found/${i.id}`, 'DELETE', `Zmazať „${i.title}“?`)}>
                      Zmazať
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {adding && <AddModal teams={teams} me={me} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load(); }} />}
      {claiming && <ClaimModal item={claiming} onClose={() => setClaiming(null)} onSaved={() => { setClaiming(null); load(); }} />}
    </div>
  );
}

function ClaimModal({ item, onClose, onSaved }: { item: Item; onClose: () => void; onSaved: () => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function send() {
    setBusy(true);
    setError(null);
    try {
      await api(`/lost-found/${item.id}/claim`, { method: 'POST', body: JSON.stringify({ note: note.trim() || null }) });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Odoslanie zlyhalo');
      setBusy(false);
    }
  }
  return (
    <Modal open onClose={onClose} title={`Je to naše: ${item.title}`}>
      <div className="space-y-3 text-sm">
        <p className="text-gray-500">Tréner dostane upozornenie a ozve sa vám. Môžete pripísať, komu vec patrí (napr. meno dieťaťa).</p>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Poznámka (voliteľné)" className="w-full rounded border border-club-100 bg-transparent px-3 py-2" />
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Zrušiť</Button>
          <Button onClick={send} disabled={busy}>{busy ? 'Odosielam…' : 'Odoslať'}</Button>
        </div>
      </div>
    </Modal>
  );
}

function AddModal({ teams, me, onClose, onSaved }: { teams: Team[]; me: ReturnType<typeof useMe>['me']; onClose: () => void; onSaved: () => void }) {
  const staff = isStaff(me);
  const own = new Set(coachTeams(me).map((t) => t.id));
  const available = teams.filter((t) => !t.isGoalkeeperGroup && (staff || own.has(t.id)));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [foundPlace, setFoundPlace] = useState('');
  const [storedWith, setStoredWith] = useState('');
  const [teamId, setTeamId] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!teamId && !staff && available[0]) setTeamId(available[0].id);
  }, [available, staff, teamId]);

  async function onFile(f: File | undefined) {
    if (!f) return;
    try {
      setPhoto(await shrinkImage(f));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Fotka zlyhala');
    }
  }
  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api('/lost-found', {
        method: 'POST',
        body: JSON.stringify({ title, description, foundPlace, storedWith, teamId: teamId || null, photoDataUrl: photo }),
      });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Uloženie zlyhalo');
      setBusy(false);
    }
  }
  const cls = 'w-full rounded border border-club-100 bg-transparent px-3 py-2 text-sm';
  return (
    <Modal open onClose={onClose} title="Nový nález">
      <div className="space-y-3 text-sm">
        <label className="block text-gray-500">Čo sa našlo
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Modrá bunda" className={cls} />
        </label>
        <label className="block text-gray-500">Fotka (voliteľné)
          <input type="file" accept="image/*" capture="environment" onChange={(e) => onFile(e.target.files?.[0])} className="mt-1 block text-xs" />
        </label>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="h-28 rounded object-cover" />
        )}
        <label className="block text-gray-500">Popis (voliteľné)
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} placeholder="Veľkosť cca 146" className={cls} />
        </label>
        <label className="block text-gray-500">Kde a kedy sa našlo
          <input value={foundPlace} onChange={(e) => setFoundPlace(e.target.value)} maxLength={200} placeholder="Tréning 9.12., Umelá tráva" className={cls} />
        </label>
        <label className="block text-gray-500">Pre družstvo (rodičia dostanú upozornenie)
          <select value={teamId} onChange={(e) => setTeamId(e.target.value)} className={cls}>
            {staff && <option value="">Celý klub</option>}
            {available.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>
        <label className="block text-gray-500">Kde je uložené / u koho
          <input value={storedWith} onChange={(e) => setStoredWith(e.target.value)} maxLength={200} placeholder="U trénera Petra" className={cls} />
        </label>
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Zrušiť</Button>
          <Button onClick={save} disabled={busy || title.trim().length < 2}>{busy ? 'Ukladám…' : 'Pridať a upozorniť rodičov'}</Button>
        </div>
      </div>
    </Modal>
  );
}
