import { describe, expect, it } from 'vitest';
import { easterSunday, holidayForDate, holidayGreeting, isThemeMode, resolveThemeSeason, themeSeasonForDate } from './seasonal-theme';

describe('sezónna téma', () => {
  it('sezóna podľa mesiaca', () => {
    expect(themeSeasonForDate(new Date('2026-12-05T10:00:00Z'))).toBe('WINTER');
    expect(themeSeasonForDate(new Date('2027-01-15T10:00:00Z'))).toBe('WINTER');
    expect(themeSeasonForDate(new Date('2027-02-28T10:00:00Z'))).toBe('WINTER');
    expect(themeSeasonForDate(new Date('2027-03-01T10:00:00Z'))).toBe('SPRING');
    expect(themeSeasonForDate(new Date('2027-06-10T10:00:00Z'))).toBe('SUMMER');
    expect(themeSeasonForDate(new Date('2027-09-10T10:00:00Z'))).toBe('AUTUMN');
    expect(themeSeasonForDate(new Date('2026-11-30T10:00:00Z'))).toBe('AUTUMN');
  });
  it('polnoc v Bratislave už patrí do nasledujúceho mesiaca', () => {
    expect(themeSeasonForDate(new Date('2026-11-30T23:30:00Z'))).toBe('WINTER'); // 1. 12. 00:30 miestneho času
  });
  it('24. – 26. 12. je vianočný motív, deň pred a po ostáva zima', () => {
    expect(themeSeasonForDate(new Date('2026-12-24T10:00:00Z'))).toBe('CHRISTMAS');
    expect(themeSeasonForDate(new Date('2026-12-23T10:00:00Z'))).toBe('WINTER');
    expect(themeSeasonForDate(new Date('2026-12-25T10:00:00Z'))).toBe('CHRISTMAS');
    expect(themeSeasonForDate(new Date('2026-12-26T10:00:00Z'))).toBe('CHRISTMAS');
    expect(themeSeasonForDate(new Date('2026-12-27T10:00:00Z'))).toBe('WINTER');
    expect(themeSeasonForDate(new Date('2026-12-23T23:30:00Z'))).toBe('CHRISTMAS'); // 24. 12. 00:30 miestneho času
    expect(resolveThemeSeason('AUTO', new Date('2026-12-24T10:00:00Z'))).toBe('CHRISTMAS');
    expect(resolveThemeSeason('CHRISTMAS', new Date('2027-07-01T10:00:00Z'))).toBe('CHRISTMAS');
  });
  it('31. 12. je silvestrovský motív', () => {
    expect(themeSeasonForDate(new Date('2026-12-31T10:00:00Z'))).toBe('NEWYEAR');
    expect(themeSeasonForDate(new Date('2026-12-30T10:00:00Z'))).toBe('WINTER');
    expect(themeSeasonForDate(new Date('2027-01-02T10:00:00Z'))).toBe('WINTER');
    expect(resolveThemeSeason('AUTO', new Date('2026-12-31T22:00:00Z'))).toBe('NEWYEARDAY'); // 1. 1. 23:00 miestneho času
    expect(resolveThemeSeason('NEWYEAR', new Date('2027-07-01T10:00:00Z'))).toBe('NEWYEAR');
  });
  it('1. 1. je novoročný motív', () => {
    expect(themeSeasonForDate(new Date('2027-01-01T10:00:00Z'))).toBe('NEWYEARDAY');
    expect(themeSeasonForDate(new Date('2026-12-31T23:30:00Z'))).toBe('NEWYEARDAY'); // 1. 1. 00:30 miestneho času
    expect(resolveThemeSeason('NEWYEARDAY', new Date('2027-07-01T10:00:00Z'))).toBe('NEWYEARDAY');
  });
  it('AUTO volí tému podľa dátumu, OFF vypne, zvolená sezóna platí vždy', () => {
    expect(resolveThemeSeason('AUTO', new Date('2026-12-05T10:00:00Z'))).toBe('WINTER');
    expect(resolveThemeSeason('AUTO', new Date('2027-04-05T10:00:00Z'))).toBe('SPRING');
    expect(resolveThemeSeason('AUTO', new Date('2027-07-15T10:00:00Z'))).toBe('SUMMER');
    expect(resolveThemeSeason('AUTO', new Date('2027-10-15T10:00:00Z'))).toBe('AUTUMN');
    expect(resolveThemeSeason('OFF', new Date('2026-12-05T10:00:00Z'))).toBeNull();
    expect(resolveThemeSeason('WINTER', new Date('2027-07-01T10:00:00Z'))).toBe('WINTER');
    expect(resolveThemeSeason('SPRING', new Date('2026-12-05T10:00:00Z'))).toBe('SPRING');
  });
  it('isThemeMode', () => {
    expect(isThemeMode('WINTER')).toBe(true);
    expect(isThemeMode('xmas')).toBe(false);
  });
  it('dátum Veľkej noci', () => {
    expect(easterSunday(2026)).toEqual([4, 5]);
    expect(easterSunday(2027)).toEqual([3, 28]);
    expect(easterSunday(2028)).toEqual([4, 16]);
  });
  it('sviatky podľa dátumu', () => {
    const d = (iso: string) => holidayForDate(new Date(`${iso}T10:00:00Z`));
    expect(d('2027-01-06')).toBe('THREEKINGS');
    expect(d('2027-02-14')).toBe('VALENTINE');
    expect(d('2027-03-26')).toBe('EASTER'); // Veľký piatok
    expect(d('2027-03-28')).toBe('EASTER');
    expect(d('2027-03-29')).toBe('EASTER'); // Veľkonočný pondelok
    expect(d('2027-03-30')).toBeNull();
    expect(d('2027-03-25')).toBeNull();
    expect(d('2027-05-09')).toBe('MOTHERS'); // 2. nedeľa v máji
    expect(d('2027-05-02')).toBeNull();
    expect(d('2027-05-16')).toBeNull();
    expect(d('2027-05-01')).toBe('STATE');
    expect(d('2027-05-08')).toBe('STATE');
    expect(d('2027-07-05')).toBe('STATE');
    expect(d('2027-08-29')).toBe('STATE');
    expect(d('2027-09-01')).toBe('STATE');
    expect(d('2027-11-17')).toBe('STATE');
    expect(d('2027-06-01')).toBe('CHILDREN');
    expect(d('2026-11-01')).toBe('ALLSAINTS');
    expect(d('2026-12-06')).toBe('MIKULAS');
    expect(d('2026-10-31')).toBe('HALLOWEEN');
    expect(d('2026-10-30')).toBeNull();
    expect(themeSeasonForDate(new Date('2027-01-06T10:00:00Z'))).toBe('THREEKINGS');
    expect(themeSeasonForDate(new Date('2027-01-07T10:00:00Z'))).toBe('WINTER');
  });
  it('pozdrav štátneho sviatku podľa dňa', () => {
    expect(holidayGreeting('STATE', new Date('2027-09-01T10:00:00Z')).title).toBe('Deň Ústavy Slovenskej republiky');
    expect(holidayGreeting('STATE', new Date('2027-07-01T10:00:00Z')).title).toBe('Štátny sviatok');
    expect(holidayGreeting('MIKULAS').title).toBe('Mikuláš je tu!');
  });
});
