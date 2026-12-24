'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface TeamSummary {
  code: string;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
}
interface Summary {
  season: string | null;
  teams: TeamSummary[];
  missing: number;
}

const PARTS = [
  { key: 'wins', label: 'výhry', color: '#2268dc' },
  { key: 'draws', label: 'remízy', color: '#56646e' },
  { key: 'losses', label: 'prehry', color: '#d0143b' },
] as const;

const count = (t: TeamSummary) => t.wins + t.draws + t.losses;
/** Podiel získaných bodov z maximálneho počtu. */
const points = (t: TeamSummary) => Math.round((100 * (3 * t.wins + t.draws)) / (3 * count(t)));
const matchesWord = (n: number) => (n === 1 ? 'zápas' : n > 1 && n < 5 ? 'zápasy' : 'zápasov');

function Bar({ team }: { team: TeamSummary }) {
  return (
    <div className="flex h-6 gap-0.5" role="img" aria-label={`${team.wins} výhier, ${team.draws} remíz, ${team.losses} prehier`}>
      {PARTS.filter((p) => team[p.key] > 0).map((p) => (
        <span key={p.key} title={p.label} className="min-w-9 text-center text-xs font-bold leading-6 text-white" style={{ flex: team[p.key], background: p.color }}>
          {Math.round((100 * team[p.key]) / count(team))}%
        </span>
      ))}
    </div>
  );
}

const headFont = 'font-[family-name:var(--head-font)] font-bold uppercase leading-none';

/** „Mládež v číslach“: obnovuje sa po návrate na stránku a každé 2 minúty, aby pribúdali skončené zápasy. */
export function SeasonSummary() {
  const [data, setData] = useState<Summary | null>(null);

  useEffect(() => {
    const load = () => api<Summary>('/matches/season-summary').then(setData).catch(() => {});
    load();
    const timer = window.setInterval(load, 120_000);
    window.addEventListener('focus', load);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, []);

  if (!data || data.teams.length === 0) return null;

  const total = data.teams.reduce(
    (a, t) => ({ code: '', wins: a.wins + t.wins, draws: a.draws + t.draws, losses: a.losses + t.losses, goalsFor: a.goalsFor + t.goalsFor, goalsAgainst: a.goalsAgainst + t.goalsAgainst }),
    { code: '', wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 },
  );
  const stats = [
    [`${points(total)}%`, 'zisk bodov'],
    [count(total), matchesWord(count(total))],
    [total.wins, 'výhier'],
    [`${total.goalsFor}:${total.goalsAgainst}`, 'skóre'],
  ];

  return (
    <section className="space-y-3">
      <h2 className="font-bold text-club-900">Mládež v číslach · sezóna {data.season}</h2>
      <div className="space-y-4 border border-[#304f75] bg-gradient-to-br from-[#142e52] to-[#141d26] p-4 text-white">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map(([value, label], i) => (
            <div key={i}>
              <div className={`${headFont} text-4xl sm:text-5xl ${i === 0 ? 'text-[#c8f567]' : ''}`}>{value}</div>
              <div className="mt-1 text-[11px] uppercase tracking-[1.5px] text-[#a2b0b9]">{label}</div>
            </div>
          ))}
        </div>
        <Bar team={total} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.teams.map((t) => (
          <div key={t.code} className="space-y-2 border border-club-100 bg-white p-3">
            <div className="flex items-end justify-between">
              <span className={`${headFont} text-3xl text-club-900`}>{t.code}</span>
              <span className="text-xs text-gray-500">
                zisk bodov <b className={`${headFont} ml-1 text-2xl text-club-900`}>{points(t)}%</b>
              </span>
            </div>
            <Bar team={t} />
            <div className="flex justify-between text-xs text-gray-500">
              <span>{count(t)} {matchesWord(count(t))} · V {t.wins} R {t.draws} P {t.losses}</span>
              <span>skóre {t.goalsFor}:{t.goalsAgainst}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-gray-500">
        <span className="text-[#6c9fff]">■</span> výhry <span className="ml-2 text-[#8796a0]">■</span> remízy <span className="ml-2 text-[#ff4d6d]">■</span> prehry · len A družstvá
        {data.missing > 0 && ` · bez zapísaného výsledku: ${data.missing}`}
      </p>
    </section>
  );
}
