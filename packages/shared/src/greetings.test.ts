import { describe, expect, it } from 'vitest';
import { groupGreetingsByDay, todayIsoBratislava } from './greetings';

describe('groupGreetingsByDay', () => {
  it('zlúči rovnaké meno a druh v ten istý deň a zoznamuje družstvá', () => {
    const days = groupGreetingsByDay([
      { date: '2026-12-24', kind: 'NAMEDAY', firstName: 'Adam', teamName: 'U13 A' },
      { date: '2026-12-24', kind: 'NAMEDAY', firstName: 'Adam', teamName: 'U8' },
      { date: '2026-12-24', kind: 'NAMEDAY', firstName: 'Adam', teamName: 'U13 A' },
      { date: '2026-12-24', kind: 'BIRTHDAY', firstName: 'Adam', teamName: 'MUŽI' },
    ]);
    expect(days).toHaveLength(1);
    expect(days[0]!.people).toEqual([
      { kind: 'NAMEDAY', firstName: 'Adam', teams: ['U13 A', 'U8'] },
      { kind: 'BIRTHDAY', firstName: 'Adam', teams: ['MUŽI'] },
    ]);
  });
  it('zoradí dni vzostupne a vynechá chýbajúce družstvo', () => {
    const days = groupGreetingsByDay([
      { date: '2026-12-07', kind: 'BIRTHDAY', firstName: 'Šimon', teamName: null },
      { date: '2026-12-05', kind: 'BIRTHDAY', firstName: 'Sebastián', teamName: 'U13 A' },
    ]);
    expect(days.map((d) => d.date)).toEqual(['2026-12-05', '2026-12-07']);
    expect(days[1]!.people[0]!.teams).toEqual([]);
  });
});

describe('todayIsoBratislava', () => {
  it('vráti dátum v pásme Bratislavy (po polnoci miestneho času už nasledujúci deň)', () => {
    expect(todayIsoBratislava(new Date('2026-12-05T23:30:00Z'))).toBe('2026-12-06');
    expect(todayIsoBratislava(new Date('2026-12-05T10:00:00Z'))).toBe('2026-12-05');
  });
});
