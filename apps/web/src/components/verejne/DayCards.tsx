import Link from 'next/link';
import type { PublicEventDto } from '@fkknv/shared';
import { dateKey, eventScore, fmtTime, fmtTimeRange, isMatchType } from '@/lib/verejne/format';

function fmtEnd(e: { startAt: string; endAt?: string | null }, tz: string): string | null {
  const r = fmtTimeRange(e.startAt, e.endAt, tz);
  return r.includes(' – ') ? r.split(' – ')[1]! : null;
}
import StateBadge from './StateBadge';

const COLORS = { MATCH: '#ff8a5c', TRAINING: '#c8f567', TOURNAMENT: '#ffd24d' } as const;

/** Najbližšie udalosti ako karty dní (rovnaký štýl ako v klubovom portáli); zobrazia sa len dni s udalosťami. */
export default function DayCards({ events, tz }: { events: PublicEventDto[]; tz: string }) {
  const today = dateKey(new Date(), tz);
  const days = new Map<string, PublicEventDto[]>();
  for (const e of events) {
    const k = dateKey(new Date(e.startAt), tz);
    days.set(k, [...(days.get(k) ?? []), e]);
  }
  const sorted = [...days.entries()].sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="day-cards">
      {sorted.map(([date, items]) => {
        const d = new Date(`${date}T00:00:00Z`);
        const isToday = date === today;
        return (
          <section key={date} className={`day-card${isToday ? ' today' : ''}`}>
            <div className="day-head">
              <b>{d.getUTCDate()}.{d.getUTCMonth() + 1}.</b>
              <span>{d.toLocaleDateString('sk-SK', { timeZone: 'UTC', weekday: 'short' })}</span>
              {isToday && <em>DNES</em>}
            </div>
            <ul>
              {items
                .slice()
                .sort((a, b) => a.startAt.localeCompare(b.startAt))
                .map((e) => {
                  const match = isMatchType(e.type);
                  const color = COLORS[e.type] ?? COLORS.TRAINING;
                  const score = eventScore(e);
                  const kind = e.type === 'TOURNAMENT' ? 'Turnaj' : match ? 'Zápas' : 'Futbalový tréning';
                  return (
                    <li key={e.id} style={{ borderLeftColor: color }}>
                      <Link href={`/kalendar/${encodeURIComponent(e.id)}`}>
                        <span className="dc-time">{fmtTime(e.startAt, tz)}{fmtEnd(e, tz) ? <small className="dc-end">do {fmtEnd(e, tz)}</small> : null}</span>
                        <span className="dc-body">
                          <span className="dc-meta">
                            <span className="dc-kind" style={{ color }}>
                              {kind}
                              {match && e.match ? ` · ${e.match.isHome ? 'doma' : 'vonku'}` : ''}
                            </span>
                            <span className="dc-team" style={{ background: color }}>{e.teamName.replace(/\s+/g, '')}</span>
                          </span>
                          <b className="dc-title">
                            {match && e.match ? `${e.match.homeName} — ${e.match.awayName}` : e.title}
                            {score ? ` · ${score}` : ''}
                          </b>
                          <StateBadge state={e.state} />
                          {e.location && <small>{e.location}</small>}
                        </span>
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
