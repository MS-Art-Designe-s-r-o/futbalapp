import { formatEventDateTimeSk, formatEventTimeSk } from '@fkknv/shared';

export interface NoticeEvent {
  type: string;
  title: string;
  startAt: Date;
  endAt: Date | null;
  location: string | null;
}

const TYPE_LABEL: Record<string, string> = {
  TRAINING: 'tréning',
  MATCH: 'zápas',
  TOURNAMENT: 'turnaj',
  PARENT_MEETING: 'rodičovské združenie',
  CLUB_EVENT: 'podujatie',
};

export const typeLabel = (type: string) => TYPE_LABEL[type] ?? 'udalosť';

const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** „19. 11. 2026, 17:00–18:30" (časy udalostí sú „nástenný" čas v UTC). */
export function formatRange(start: Date, end: Date | null): string {
  return formatEventDateTimeSk(start) + (end ? `–${formatEventTimeSk(end)}` : '');
}

/** Zoznam zmien medzi starým a novým stavom udalosti (slovensky, pre push aj e-mail). */
export function diffEvent(
  before: { title: string; startAt: Date; endAt: Date | null; location: string | null; address?: string | null },
  after: { title: string; startAt: Date; endAt: Date | null; location: string | null; address?: string | null },
): string[] {
  const out: string[] = [];
  const t = (d: Date | null) => (d ? d.getTime() : null);
  if (t(before.startAt) !== t(after.startAt) || t(before.endAt) !== t(after.endAt)) {
    out.push(`Termín: ${formatRange(before.startAt, before.endAt)} → ${formatRange(after.startAt, after.endAt)}`);
  }
  if ((before.location ?? '') !== (after.location ?? '')) {
    out.push(`Miesto: ${before.location || '—'} → ${after.location || '—'}`);
  }
  if ((before.address ?? '') !== (after.address ?? '')) {
    out.push(`Adresa: ${before.address || '—'} → ${after.address || '—'}`);
  }
  if (before.title !== after.title) out.push(`Názov: ${before.title} → ${after.title}`);
  return out;
}

export interface Notice {
  pushTitle: string;
  pushBody: string;
  subject: string;
  html: string;
}

/**
 * Text upozornenia rodičom: zrušenie alebo zmena udalosti.
 * `series` = dátumy viacerých zrušených termínov (opakovaný tréning).
 */
export function buildNotice(kind: 'CANCELLED' | 'CHANGED', e: NoticeEvent, changes: string[] = [], series: Date[] = []): Notice {
  const what = typeLabel(e.type);
  const cancelled = kind === 'CANCELLED';
  const multi = series.length > 1;

  const pushTitle = cancelled ? (multi ? `Zrušené termíny: ${e.title}` : `Zrušené: ${e.title}`) : `Zmena: ${e.title}`;
  let pushBody: string;
  if (cancelled) {
    pushBody = multi
      ? `Zrušených ${series.length} termínov, najbližší ${formatEventDateTimeSk(series[0]!)}.`
      : `${formatRange(e.startAt, e.endAt)}${e.location ? `, ${e.location}` : ''} sa neuskutoční.`;
  } else {
    pushBody = changes.join(' · ') || `Údaje o udalosti sa zmenili (${formatRange(e.startAt, e.endAt)}).`;
  }
  if (pushBody.length > 180) pushBody = `${pushBody.slice(0, 177)}…`;

  const subject = cancelled
    ? `${multi ? 'Zrušenie termínov' : `Zrušenie: ${what}`} — ${e.title}`
    : `Zmena: ${what} — ${e.title}`;

  const row = (k: string, v: string) => `<tr><td style="color:#6b7280;padding:2px 8px 2px 0;vertical-align:top">${k}</td><td>${v}</td></tr>`;
  const rows: string[] = [row('Udalosť:', `<strong>${esc(e.title)}</strong>`)];
  if (cancelled) {
    if (multi) {
      const shown = series.slice(0, 8).map((d) => `<s>${esc(formatEventDateTimeSk(d))}</s>`).join('<br>');
      rows.push(row('Zrušené termíny:', shown + (series.length > 8 ? `<br>… a ďalších ${series.length - 8}` : '')));
    } else {
      rows.push(row('Termín:', `<s>${esc(formatRange(e.startAt, e.endAt))}</s>`));
    }
    if (e.location) rows.push(row('Kde:', esc(e.location)));
  } else {
    for (const c of changes) {
      const [label, ...rest] = c.split(': ');
      rows.push(row(`${esc(label ?? '')}:`, esc(rest.join(': '))));
    }
    rows.push(row('Aktuálny termín:', `<strong>${esc(formatRange(e.startAt, e.endAt))}</strong>`));
    if (e.location) rows.push(row('Kde:', esc(e.location)));
  }
  const heading = cancelled ? (multi ? 'Zrušenie termínov' : `Zrušenie: ${what}`) : `Zmena: ${what}`;
  const banner = cancelled
    ? `<p style="background:#fde8ec;color:#b0123a;padding:10px 14px;border-radius:6px;font-weight:bold">${multi ? 'Tieto termíny sa neuskutočnia.' : 'Udalosť sa neuskutoční.'}</p>`
    : '';
  const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;color:#16223c">
        <h2 style="color:#1a2848">${esc(heading)}</h2>
        ${banner}
        <table style="margin:10px 0;font-size:15px">${rows.join('')}</table>
        <p><a href="https://fkknv.sk/prihlasenie" style="display:inline-block;background:#2b4278;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Otvoriť portál</a></p>
        <p style="color:#6b7280;font-size:12px">FK Košická Nová Ves</p>
      </div>`;
  return { pushTitle, pushBody, subject, html };
}
