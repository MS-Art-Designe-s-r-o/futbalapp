import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { MembersService } from './members.service';

function setup(opts: { userId?: string | null; guardians?: string[]; clash?: boolean; isDemo?: boolean }) {
  const prisma = {
    member: {
      findUnique: vi.fn().mockResolvedValue({ id: 'm1', isDemo: opts.isDemo ?? false, userId: opts.userId ?? null, guardians: (opts.guardians ?? []).map((userId) => ({ userId })) }),
      findFirst: vi.fn().mockResolvedValue(opts.clash ? { memberships: [{ team: { name: 'U13 A' } }] } : null),
      update: vi.fn().mockResolvedValue({}),
    },
    season: { findFirst: vi.fn().mockResolvedValue({ id: 's1' }) },
    teamMembership: { findMany: vi.fn().mockResolvedValue([{ team: { id: 't1', name: 'U13 A' } }]) },
  };
  const svc = new MembersService(prisma as never, {} as never, {} as never, {} as never, {} as never);
  return { svc, prisma };
}
const parent = { id: 'u1', isDemo: false, roles: [{ role: 'PARENT', teamId: null }] } as never;

describe('MembersService.setJerseyNumber', () => {
  it('rodič zapíše voľné číslo priamo k členovi', async () => {
    const { svc, prisma } = setup({ guardians: ['u1'] });
    await svc.setJerseyNumber('m1', 7, parent);
    expect(prisma.member.update).toHaveBeenCalledWith({ where: { id: 'm1' }, data: { jerseyNumber: 7 } });
    const where = prisma.member.findFirst.mock.calls[0]![0].where;
    expect(where).toMatchObject({ id: { not: 'm1' }, status: 'ACTIVE', jerseyNumber: 7, isDemo: false });
    expect(where.memberships.some).toEqual({ seasonId: 's1', leftAt: null, teamId: { in: ['t1'] } });
  });

  it('duplicitu v družstve odmietne a nič nezapíše (bez mena iného hráča)', async () => {
    const { svc, prisma } = setup({ guardians: ['u1'], clash: true });
    const err = await svc.setJerseyNumber('m1', 10, parent).catch((e) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect(String(err.message)).toContain('Číslo 10');
    expect(prisma.member.update).not.toHaveBeenCalled();
  });

  it('cudzie dieťa → 403', async () => {
    const { svc, prisma } = setup({ guardians: ['iny'] });
    await expect(svc.setJerseyNumber('m1', 7, parent)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.member.update).not.toHaveBeenCalled();
  });

  it('hráč sám (jeho konto) smie zadať číslo', async () => {
    const { svc, prisma } = setup({ userId: 'u1' });
    await svc.setJerseyNumber('m1', 5, parent);
    expect(prisma.member.update).toHaveBeenCalled();
  });

  it('neplatné číslo → 400; null zruší číslo bez kontroly duplicít', async () => {
    const { svc, prisma } = setup({ guardians: ['u1'] });
    await expect(svc.setJerseyNumber('m1', 100, parent)).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.setJerseyNumber('m1', 1.5, parent)).rejects.toBeInstanceOf(BadRequestException);
    await svc.setJerseyNumber('m1', null, parent);
    expect(prisma.member.findFirst).not.toHaveBeenCalled();
    expect(prisma.member.update).toHaveBeenCalledWith({ where: { id: 'm1' }, data: { jerseyNumber: null } });
  });
});
