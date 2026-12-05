import { describe, expect, it } from 'vitest';
import { isThemeMode, resolveThemeSeason, themeSeasonForDate } from './seasonal-theme';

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
});
