import { describe, expect, it } from 'vitest';
import { summarizeSeason, type SummaryMatch } from './season-summary';

const now = new Date('2026-12-24T12:00:00Z');
const m = (over: Partial<SummaryMatch>): SummaryMatch => ({
  categoryCode: 'U13', teamName: 'U13 A', state: 'FINISHED', startAt: new Date('2026-09-01T10:00:00Z'), scoreUs: 2, scoreThem: 1, ...over,
});

describe('bilancia sezóny', () => {
  it('nezapočíta B družstvá, dospelých a zrušené zápasy', () => {
    const r = summarizeSeason([m({}), m({ teamName: 'U13 B' }), m({ categoryCode: 'MUZI', teamName: 'MUZI' }), m({ state: 'CANCELLED' })], now);
    expect(r).toEqual({ teams: [{ code: 'U13', wins: 1, draws: 0, losses: 0, goalsFor: 2, goalsAgainst: 1 }], missing: 0 });
  });

  it('prebiehajúci zápas počíta až po dni, budúce nepočíta', () => {
    const today = new Date('2026-12-24T10:00:00Z');
    const r = summarizeSeason(
      [m({ state: 'LIVE', scoreUs: 0, scoreThem: 0 }), m({ state: 'LIVE', startAt: today }), m({ state: 'PLANNED', scoreUs: null, scoreThem: null })],
      now,
    );
    expect(r.teams[0]).toMatchObject({ draws: 1, wins: 0 });
    expect(r.missing).toBe(1);
  });
});
