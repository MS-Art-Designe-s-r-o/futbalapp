'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { canManage, coachTeams, isStaff, useMe } from '@/lib/auth';
import { Button, Card, ErrorText, Modal } from '@/components/ui';

interface Poll {
  id: string;
  question: string;
  description: string | null;
  authorName: string;
  teams: Array<{ id: string; name: string }>;
  closesAt: string;
  open: boolean;
  total: number;
  myOptionId: string | null;
  canVote: boolean;
  canManage: boolean;
  voted: number | null;
  expected: number | null;
  nonVoters: string[];
  options: Array<{ id: string; label: string; votes: number }>;
}
interface Team {
  id: string;
  name: string;
  isGoalkeeperGroup?: boolean;
}

const fmt = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function PollsPage() {
  const { me } = useMe();
  const manage = canManage(me);
  const [polls, setPolls] = useState<Poll[] | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Poll[]>('/polls').then(setPolls).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('nova') === '1') setAdding(true);
  }, []);
  useEffect(() => {
    if (manage) api<Team[]>('/seasons/teams').then(setTeams).catch(() => {});
  }, [manage]);

  async function act(path: string, method: 'POST' | 'DELETE', body?: unknown, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setError(null);
    try {
      await api(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Akcia zlyhala');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-club-900">Ankety</h1>
        {manage && (
          <Button onClick={() => setAdding(true)} className="ml-auto">
            + Nová anketa
          </Button>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
      {polls && polls.length === 0 && <Card className="text-sm text-gray-500">Zatiaľ tu nie sú žiadne ankety.</Card>}
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(320px,1fr))]">
        {(polls ?? []).map((p) => {
          const showResults = !!p.myOptionId || !p.open || p.canManage;
          return (
            <div key={p.id} className={`space-y-3 rounded-xl border border-club-100 bg-white p-4 ${p.open ? '' : 'opacity-70'}`}>
              <div className="flex flex-wrap gap-1">
                <span className="rounded bg-[var(--lime)] px-1.5 text-xs font-extrabold text-[#0d1718]">{p.teams.length ? p.teams.map((t) => t.name).join(', ') : 'Celý klub'}</span>
                <span className={`rounded px-1.5 text-xs font-bold ${p.open ? 'bg-blue-600 text-white' : 'bg-gray-600 text-white'}`}>{p.open ? 'Prebieha' : 'Uzavretá'}</span>
              </div>
              <b className="block text-lg leading-tight text-club-900">{p.question}</b>
              {p.description && <p className="text-sm text-gray-500">{p.description}</p>}
              <p className="text-xs text-gray-500">
                {p.authorName} · {p.open ? 'do' : 'uzavretá'} {fmt(p.closesAt)}
              </p>
              <div className="space-y-2">
                {p.options.map((o) => {
                  const pct = p.total ? Math.round((o.votes / p.total) * 100) : 0;
                  const mine = p.myOptionId === o.id;
                  const clickable = p.open && p.canVote;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      disabled={!clickable}
                      onClick={() => act(`/polls/${p.id}/vote`, 'POST', { optionId: o.id })}
                      className={`relative block w-full overflow-hidden rounded-lg border px-3 py-2 text-left text-sm ${mine ? 'border-[var(--lime)]' : 'border-club-100'} ${clickable ? 'hover:bg-club-50' : ''}`}
                    >
                      {showResults && <span className="absolute inset-y-0 left-0 bg-[var(--lime)]/30" style={{ width: `${pct}%` }} />}
                      <span className="relative flex justify-between gap-2">
                        <span>{mine ? '✓ ' : ''}{o.label}</span>
                        {showResults && <b>{o.votes} · {pct} %</b>}
                      </span>
                    </button>
                  );
                })}
              </div>
              {p.open && p.canVote && !p.myOptionId && <p className="text-xs text-gray-500">Kliknutím na možnosť hlasujete. Hlas môžete do uzávierky zmeniť.</p>}
              {p.expected !== null && (
                <p className="text-xs text-gray-500">Hlasovalo {p.voted} z {p.expected}</p>
              )}
              {p.canManage && p.nonVoters.length > 0 && (
                <details className="text-xs text-gray-500">
                  <summary className="cursor-pointer">Nehlasovali ({p.nonVoters.length})</summary>
                  <p className="mt-1">{p.nonVoters.join(', ')}</p>
                </details>
              )}
              {p.canManage && (
                <div className="flex flex-wrap gap-2">
                  {p.open && <Button variant="ghost" onClick={() => act(`/polls/${p.id}/remind`, 'POST')}>Pripomenúť</Button>}
                  {p.open && <Button variant="ghost" onClick={() => act(`/polls/${p.id}/close`, 'POST', undefined, 'Uzavrieť anketu a rozoslať výsledok?')}>Uzavrieť</Button>}
                  <Button variant="danger" onClick={() => act(`/polls/${p.id}`, 'DELETE', undefined, `Zmazať anketu „${p.question}“?`)}>Zmazať</Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {adding && <AddModal teams={teams} me={me} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load(); }} />}
    </div>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const defaultClose = () => {
  const d = new Date(Date.now() + 3 * 86400_000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T18:00`;
};

function AddModal({ teams, me, onClose, onSaved }: { teams: Team[]; me: ReturnType<typeof useMe>['me']; onClose: () => void; onSaved: () => void }) {
  const staff = isStaff(me);
  const own = new Set(coachTeams(me).map((t) => t.id));
  const available = teams.filter((t) => !t.isGoalkeeperGroup && (staff || own.has(t.id)));
  const [question, setQuestion] = useState('');
  const [description, setDescription] = useState('');
  const [options, setOptions] = useState(['Áno', 'Nie']);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [wholeClub, setWholeClub] = useState(false);
  const [closesAt, setClosesAt] = useState(defaultClose());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: string) => setTeamIds((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const valid = question.trim().length >= 3 && options.filter((o) => o.trim()).length >= 2 && (wholeClub || teamIds.length > 0);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api('/polls', {
        method: 'POST',
        body: JSON.stringify({ question, description, options, teamIds: wholeClub ? [] : teamIds, closesAt: new Date(closesAt).toISOString() }),
      });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Uloženie zlyhalo');
      setBusy(false);
    }
  }
  const cls = 'w-full rounded border border-club-100 bg-transparent px-3 py-2 text-sm';
  return (
    <Modal open onClose={onClose} title="Nová anketa">
      <div className="space-y-3 text-sm">
        <label className="block text-gray-500">Otázka
          <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200} placeholder="Ideme na turnaj v Prešove 14. 2.?" className={cls} />
        </label>
        <label className="block text-gray-500">Popis (voliteľné)
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} placeholder="Odchod 7:00, cena 15 € / hráč" className={cls} />
        </label>
        <div className="text-gray-500">Možnosti
          <div className="mt-1 space-y-1.5">
            {options.map((o, i) => (
              <div key={i} className="flex gap-2">
                <input value={o} onChange={(e) => setOptions((s) => s.map((x, k) => (k === i ? e.target.value : x)))} maxLength={100} className={cls} />
                {options.length > 2 && <Button variant="ghost" onClick={() => setOptions((s) => s.filter((_, k) => k !== i))}>✕</Button>}
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {options.length < 8 && <Button variant="ghost" onClick={() => setOptions((s) => [...s, ''])}>+ Možnosť</Button>}
            <Button variant="ghost" onClick={() => setOptions(['Áno', 'Nie', 'Neviem'])}>Šablóna Áno / Nie / Neviem</Button>
          </div>
        </div>
        <div className="text-gray-500">Komu (hlasujú hráči aj rodičia)
          <div className="mt-1 flex flex-wrap gap-1.5">
            {staff && (
              <button type="button" onClick={() => setWholeClub((v) => !v)} className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${wholeClub ? 'border-[var(--lime)] bg-[var(--lime)] text-[#0d1718]' : 'border-club-100'}`}>Celý klub</button>
            )}
            {!wholeClub && available.map((t) => (
              <button key={t.id} type="button" onClick={() => toggle(t.id)} className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${teamIds.includes(t.id) ? 'border-[var(--lime)] bg-[var(--lime)] text-[#0d1718]' : 'border-club-100'}`}>{t.name}</button>
            ))}
          </div>
        </div>
        <label className="block text-gray-500">Uzávierka
          <input type="datetime-local" value={closesAt} onChange={(e) => setClosesAt(e.target.value)} className={cls} />
        </label>
        <p className="text-xs text-gray-500">Po uzávierke dostanú všetci účastníci výsledok ako upozornenie v aplikácii aj e-mailom.</p>
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Zrušiť</Button>
          <Button onClick={save} disabled={busy || !valid}>{busy ? 'Ukladám…' : 'Zverejniť a upozorniť'}</Button>
        </div>
      </div>
    </Modal>
  );
}
