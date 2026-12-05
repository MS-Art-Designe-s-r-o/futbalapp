import { describe, expect, it, vi } from 'vitest';
import { ThemeService } from './theme.service';

function make(value: string | null) {
  const prisma = {
    clubSetting: {
      findUnique: vi.fn(async () => (value ? { key: 'seasonalTheme', value } : null)),
      upsert: vi.fn(async () => ({})),
    },
  };
  return { prisma, svc: new ThemeService(prisma as never) };
}

describe('ThemeService', () => {
  it('bez nastavenia je režim AUTO a v decembri sa zapne zima', async () => {
    const { svc } = make(null);
    expect(await svc.current(new Date('2026-12-05T10:00:00Z'))).toEqual({ mode: 'AUTO', season: 'WINTER' });
  });
  it('OFF vypne tému aj v zime a neplatná uložená hodnota sa berie ako AUTO', async () => {
    expect(await make('OFF').svc.current(new Date('2026-12-05T10:00:00Z'))).toEqual({ mode: 'OFF', season: null });
    expect((await make('blbost').svc.current(new Date('2026-12-05T10:00:00Z'))).mode).toBe('AUTO');
  });
  it('uloží platný režim a odmietne neplatný', async () => {
    const { svc, prisma } = make(null);
    await svc.setMode('WINTER');
    expect(prisma.clubSetting.upsert).toHaveBeenCalledWith({ where: { key: 'seasonalTheme' }, create: { key: 'seasonalTheme', value: 'WINTER' }, update: { value: 'WINTER' } });
    await expect(svc.setMode('vianoce')).rejects.toThrow('Neplatný');
  });
});
