import { describe, expect, it } from 'vitest';
import { buildNotice, diffEvent, formatRange } from './event-notify-format';

const ev = {
  type: 'TRAINING',
  title: 'Tréning U10',
  startAt: new Date('2030-01-15T17:00:00Z'),
  endAt: new Date('2030-01-15T18:30:00Z'),
  location: 'Umelka <A>',
};

describe('diffEvent', () => {
  it('popíše zmenu termínu, miesta a názvu', () => {
    const after = { ...ev, startAt: new Date('2030-01-16T17:00:00Z'), endAt: new Date('2030-01-16T18:30:00Z'), location: 'Hala', title: 'Tréning U10 B' };
    const d = diffEvent({ ...ev, address: null }, { ...after, address: null });
    expect(d).toHaveLength(3);
    expect(d[0]).toContain('Termín:');
    expect(d[0]).toContain('→');
    expect(d[1]).toBe('Miesto: Umelka <A> → Hala');
    expect(d[2]).toBe('Názov: Tréning U10 → Tréning U10 B');
  });

  it('bez zmeny vráti prázdny zoznam', () => {
    expect(diffEvent({ ...ev, address: null }, { ...ev, address: null })).toEqual([]);
  });
});

describe('buildNotice', () => {
  it('zrušenie jednej udalosti: push, predmet aj e-mail, text je escapovaný', () => {
    const n = buildNotice('CANCELLED', ev);
    expect(n.pushTitle).toBe('Zrušené: Tréning U10');
    expect(n.pushBody).toContain('sa neuskutoční');
    expect(n.subject).toBe('Zrušenie: tréning — Tréning U10');
    expect(n.html).toContain('Udalosť sa neuskutoční.');
    expect(n.html).toContain('Umelka &lt;A&gt;');
    expect(n.html).not.toContain('<A>');
  });

  it('zrušenie série uvedie počet termínov', () => {
    const n = buildNotice('CANCELLED', ev, [], [new Date('2030-01-15T17:00:00Z'), new Date('2030-01-22T17:00:00Z')]);
    expect(n.pushTitle).toBe('Zrušené termíny: Tréning U10');
    expect(n.pushBody).toContain('Zrušených 2 termínov');
    expect(n.html).toContain('Zrušené termíny:');
  });

  it('zmena: push obsahuje zmeny, e-mail aktuálny termín', () => {
    const n = buildNotice('CHANGED', ev, ['Miesto: A → B', 'Názov: X → Y']);
    expect(n.pushTitle).toBe('Zmena: Tréning U10');
    expect(n.pushBody).toBe('Miesto: A → B · Názov: X → Y');
    expect(n.subject).toBe('Zmena: tréning — Tréning U10');
    expect(n.html).toContain('Aktuálny termín:');
    expect(n.html).toContain(formatRange(ev.startAt, ev.endAt));
  });

  it('dlhý push sa skráti', () => {
    const n = buildNotice('CHANGED', ev, ['Názov: ' + 'x'.repeat(300)]);
    expect(n.pushBody.length).toBeLessThanOrEqual(180);
  });
});
