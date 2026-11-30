import { describe, expect, it } from 'vitest';
import { ageOn, buildEmailHtml, buildPush, categoriesFor, isBirthdayToday, namedayFor, normName } from './greetings.logic';

describe('namedayFor', () => {
  it('slovenské meno nájde v SK kalendári', () => {
    expect(namedayFor('Marek')).toMatchObject({ calendar: 'SK', dates: ['04-25'] });
    expect(namedayFor('Peter')?.dates).toContain('06-29');
  });
  it('maďarské meno (s diakritikou aj bez) nájde v HU', () => {
    expect(namedayFor('Balázs')?.calendar).toBe('HU');
    expect(namedayFor('Balazs')?.calendar).toBe('HU');
    expect(namedayFor('Bence')?.calendar).toBe('HU');
    expect(namedayFor('Csongor')?.calendar).toBe('HU');
  });
  it('viac krstných mien: použije prvé nájdené, SK má prednosť', () => {
    expect(namedayFor('Ján Marek')?.name).toBe('Ján');
    expect(namedayFor('Xyzzy Marek')?.name).toBe('Marek');
  });
  it('zdrobneniny: Danka → Dana (16. 4.), Sandro → Alexander', () => {
    expect(namedayFor('Danka')).toMatchObject({ calendar: 'SK', dates: ['04-16'] });
    expect(namedayFor('Sandro Artem')?.dates).toEqual(['02-27']);
  });
  it('neznáme meno = null', () => {
    expect(namedayFor('Qwxzv')).toBeNull();
    expect(namedayFor('')).toBeNull();
  });
  it('normName odstráni diakritiku', () => expect(normName('Šimon-Žofia')).toBe('simon-zofia'));
});

describe('narodeniny', () => {
  const d = (s: string) => new Date(`${s}T00:00:00Z`);
  it('rovnaký deň a mesiac; 29. 2. v nepriestupnom roku 28. 2.', () => {
    expect(isBirthdayToday(d('2016-04-25'), d('2026-04-25'))).toBe(true);
    expect(isBirthdayToday(d('2016-04-25'), d('2026-04-26'))).toBe(false);
    expect(isBirthdayToday(d('2016-02-29'), d('2026-02-28'))).toBe(true);
    expect(isBirthdayToday(d('2016-02-29'), d('2028-02-28'))).toBe(false);
    expect(isBirthdayToday(d('2016-02-29'), d('2028-02-29'))).toBe(true);
  });
  it('vek a kategória (U9 → U10 v ďalšej sezóne)', () => {
    expect(ageOn(d('2017-04-25'), d('2026-04-25'))).toBe(9);
    const c = categoriesFor(d('2017-04-25'), d('2026-04-25'));
    expect(c.current).toBe('U9');
    expect(c.next).toBe('U10');
  });
});

describe('texty', () => {
  it('dieťa → rodičom; dospelý → priamo; HTML escapuje meno', () => {
    const base = { firstName: 'Marek', sex: 'M', age: 9, categories: { current: 'U9', next: 'U10' } };
    expect(buildPush({ ...base, kind: 'BIRTHDAY', toParent: true }).title).toContain('Marek má dnes narodeniny');
    expect(buildPush({ ...base, kind: 'NAMEDAY', toParent: false }).title).toContain('Marek, všetko najlepšie k meninám');
    const html = buildEmailHtml({ ...base, kind: 'BIRTHDAY', toParent: true });
    expect(html).toContain('Vážení rodičia');
    expect(html).toContain('U10');
    expect(buildEmailHtml({ ...base, firstName: '<b>X</b>', kind: 'NAMEDAY', toParent: true })).not.toContain('<b>X</b>');
  });
});
