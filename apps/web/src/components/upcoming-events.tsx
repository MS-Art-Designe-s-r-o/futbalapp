'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { todayIsoBratislava } from '@fkknv/shared';
import { MediaBadge } from '@/components/video-icon';
import { TrainingNotesView } from '@/components/training-notes';

export interface UpcomingEvent {
  id: string;
  type: string;
  title: string;
  startAt: string; // nástenný čas vedený ako UTC
  location: string | null;
  team: { name: string } | null;
  match: { id: string; opponent: string; isHome: boolean; opponentLogo: string | null } | null;
  infoText?: string | null;
  bringItems?: string[];
  ballSize?: number | null;
  _count?: { photos: number; videos: number };
}

export const KINDS: Record<string, { label: string; color: string }> = {
  MATCH: { label: 'Zápas', color: '#ff8a5c' },
  TRAINING: { label: 'Tréning', color: '#c8f567' },
  TOURNAMENT: { label: 'Turnaj', color: '#ffd24d' },
  PARENT_MEETING: { label: 'Rodičovské', color: '#b58cff' },
  CLUB_EVENT: { label: 'Podujatie', color: '#7fb0ff' },
};
const FILTERS: Array<{ key: string; label: string; types: string[] | null }> = [
  { key: 'ALL', label: 'Všetko', types: null },
  { key: 'MATCH', label: 'Zápasy', types: ['MATCH'] },
  { key: 'TRAINING', label: 'Tréningy', types: ['TRAINING'] },
  { key: 'TOURNAMENT', label: 'Turnaje', types: ['TOURNAMENT'] },
];
const DAYS = 14;

function hrefFor(e: UpcomingEvent): string {
  if (e.match) return `/portal/zapasy/${e.match.id}`;
  if (e.type === 'TOURNAMENT') return `/portal/turnaje/${e.id}`;
  if (e.type === 'TRAINING') return `/portal/dochadzka/${e.id}`;
  return '/portal/udalosti';
}

/** Najbližšie udalosti (zápasy, tréningy, turnaje…): karta pre každý z nasledujúcich 14 dní, dnešná zvýraznená. */
export function UpcomingEvents({ events, showMedia }: { events: UpcomingEvent[]; showMedia: boolean }) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState('ALL');
  const types = FILTERS.find((f) => f.key === filter)?.types ?? null;
  const today = todayIsoBratislava();
  const dayList = Array.from({ length: DAYS }, (_, i) => new Date(Date.parse(`${today}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10));
  const scroll = (dir: number) => stripRef.current?.scrollBy({ left: dir * 500, behavior: 'smooth' });

  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="font-bold text-club-900">Najbližšie udalosti</h2>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${filter === f.key ? 'border-[var(--lime)] bg-[var(--lime)] text-[#0d1718]' : 'border-club-100 text-gray-500 hover:bg-club-50'}`}
            >
              {f.label}
            </button>
          ))}
          <button type="button" onClick={() => scroll(-1)} aria-label="Skôr" className="ml-1 h-7 w-7 rounded border border-club-100 text-club-700 hover:bg-club-50">‹</button>
          <button type="button" onClick={() => scroll(1)} aria-label="Neskôr" className="h-7 w-7 rounded border border-club-100 text-club-700 hover:bg-club-50">›</button>
        </div>
      </div>
      <div ref={stripRef} className="flex snap-x gap-3 overflow-x-auto pb-2">
        {dayList.map((date) => {
          const isToday = date === today;
          const d = new Date(`${date}T00:00:00Z`);
          const items = events
            .filter((e) => e.startAt.slice(0, 10) === date && (!types || types.includes(e.type)))
            .sort((a, b) => a.startAt.localeCompare(b.startAt));
          return (
            <div
              key={date}
              className={`w-60 shrink-0 snap-start overflow-hidden rounded-xl border bg-white ${isToday ? 'border-[var(--lime)] shadow-[0_0_24px_#c8f56744]' : 'border-club-100'}`}
            >
              <div className={`flex items-baseline gap-2 px-3.5 py-2.5 ${isToday ? 'bg-[var(--lime)] text-[#0d1718]' : 'bg-club-50'}`}>
                <b className="text-3xl font-bold leading-none tabular-nums">{d.getUTCDate()}.{d.getUTCMonth() + 1}.</b>
                <span className="text-xs uppercase tracking-wider opacity-70">{d.toLocaleDateString('sk-SK', { timeZone: 'UTC', weekday: 'short' })}</span>
                {isToday && <span className="ml-auto rounded bg-[#0d1718] px-2 py-0.5 text-xs font-bold tracking-widest text-[var(--lime)]">DNES</span>}
              </div>
              {items.length === 0 ? (
                <div className="border-t border-club-100 px-3.5 py-4 text-xs text-gray-500">Bez udalostí</div>
              ) : (
                <ul>
                  {items.map((e) => {
                    const k = KINDS[e.type] ?? KINDS.CLUB_EVENT!;
                    const t = new Date(e.startAt);
                    const time = `${String(t.getUTCHours()).padStart(2, '0')}:${String(t.getUTCMinutes()).padStart(2, '0')}`;
                    const m = e.match;
                    return (
                      <li key={e.id} className="border-t border-club-100" style={{ borderLeft: `4px solid ${k.color}` }}>
                        <Link href={hrefFor(e)} className="flex gap-2.5 px-3 py-2.5 hover:bg-club-50">
                          <span className="w-11 shrink-0 pt-0.5 text-xl font-bold leading-none tabular-nums text-club-900">{time}</span>
                          <span className="min-w-0 flex-1 leading-tight">
                            <span className="block text-[11px] font-bold uppercase tracking-widest" style={{ color: k.color }}>
                              {k.label}
                              {m ? ` · ${m.isHome ? 'doma' : 'vonku'}` : ''}
                            </span>
                            <b className="mt-0.5 flex items-center gap-1.5 text-sm text-club-900">
                              {m?.opponentLogo && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={m.opponentLogo} alt="" className="h-5 w-5 shrink-0 object-contain" onError={(ev) => (ev.currentTarget.style.visibility = 'hidden')} />
                              )}
                              <span className="min-w-0">{m ? `${m.isHome ? 'vs' : '@'} ${m.opponent}` : e.title}</span>
                              {showMedia && e.type === 'TRAINING' && <MediaBadge photos={e._count?.photos} videos={e._count?.videos} size={13} />}
                            </b>
                            {e.type === 'TRAINING' && <TrainingNotesView notes={e.infoText} items={e.bringItems} ballSize={e.ballSize} />}
                            {(e.team || e.location) && (
                              <span className="mt-1 flex items-center gap-1.5">
                                {e.team && (
                                  <span className="shrink-0 rounded px-1.5 py-px text-xs font-extrabold" style={{ background: k.color, color: '#0d1718' }}>
                                    {e.team.name}
                                  </span>
                                )}
                                {e.location && <small className="min-w-0 truncate text-xs text-gray-500">{e.location}</small>}
                              </span>
                            )}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
