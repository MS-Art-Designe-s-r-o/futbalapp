import Link from 'next/link';
import type { PublicEventDto } from '@fkknv/shared';
import { categoryColor, eventTypeColor } from '@/lib/colors';
import { dateKey, fmtTime, fmtTimeRange, isMatchType } from '@/lib/verejne/format';

const WEEKDAYS = ['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'];

const compactTeam = (name: string) => name.replace(/\s+/g, '');

function label(e: PublicEventDto): string {
  const team = compactTeam(e.teamName);
  if (isMatchType(e.type) && e.match) return `${team} ⚽ ${e.match.opponent}`;
  return `${team} Tréning`;
}

/** Mesačná mriežka udalostí (rovnaký vzhľad ako kalendár v portáli). Na mobile ju nahrádza zoznam. */
export default function MonthGrid({ month, events, tz }: { month: string; events: PublicEventDto[]; tz: string }) {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const startWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Po = 0
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();

  const byDay = new Map<number, PublicEventDto[]>();
  for (const e of events) {
    const day = Number(dateKey(new Date(e.startAt), tz).slice(8, 10));
    byDay.set(day, [...(byDay.get(day) ?? []), e]);
  }

  const cells: Array<number | null> = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const today = dateKey(new Date(), tz);

  return (
    <div className="cal-wrap">
      <div className="cal-head">
        {WEEKDAYS.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>
      <div className="cal-grid">
        {cells.map((d, i) => {
          if (!d) return <div key={i} className="cal-cell empty-cell" />;
          const key = `${month}-${String(d).padStart(2, '0')}`;
          const list = (byDay.get(d) ?? []).slice().sort((a, b) => a.startAt.localeCompare(b.startAt));
          return (
            <div key={i} className={`cal-cell${key === today ? ' today' : ''}${i % 7 >= 5 ? ' weekend' : ''}`}>
              <div className="cal-day">
                <span>{d}</span>
                {list.length > 0 && <small>{list.length}×</small>}
              </div>
              {list.map((e) => {
                const match = isMatchType(e.type);
                const c = e.categoryCode ? categoryColor(e.categoryCode) : eventTypeColor(e.type);
                const time = fmtTime(e.startAt, tz);
                return (
                  <Link
                    key={e.id}
                    href={`/kalendar/${encodeURIComponent(e.id)}`}
                    title={`${fmtTimeRange(e.startAt, e.endAt, tz)} · ${label(e)}`}
                    className={`cal-ev${match ? ' match' : ''}`}
                    style={{ backgroundColor: c.bg, color: c.text, borderLeftColor: c.text }}
                  >
                    <b>{time}</b> {label(e)}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
