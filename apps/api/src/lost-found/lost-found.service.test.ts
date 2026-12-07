import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { LostFoundService } from './lost-found.service';

const PHOTO = 'data:image/jpeg;base64,/9j/AAAA';
const user = (role: string, teamId: string | null = null, id = 'u1') => ({ id, isDemo: false, roles: [{ role, teamId }] }) as never;

function setup(over: Record<string, unknown> = {}) {
  const prisma = {
    season: { findFirst: vi.fn().mockResolvedValue({ id: 's1' }) },
    team: { findUnique: vi.fn().mockResolvedValue({ id: 't1', isDemo: false }) },
    teamMembership: { findMany: vi.fn().mockResolvedValue([{ teamId: 't1' }]) },
    member: { findMany: vi.fn().mockResolvedValue([{ userId: 'pl1', guardians: [{ userId: 'p1' }, { userId: 'p2' }] }]) },
    lostItem: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue({ id: 'i1', isDemo: false, status: 'FOUND', teamId: 't1', createdById: 'coach1', title: 'Bunda' }),
      create: vi.fn().mockResolvedValue({ id: 'i1', title: 'Bunda', team: { name: 'U13 A' } }),
      update: vi.fn().mockResolvedValue({}),
      delete: vi.fn().mockResolvedValue({}),
    },
    lostItemClaim: { upsert: vi.fn().mockResolvedValue({}) },
    user: { findUnique: vi.fn().mockResolvedValue({ firstName: 'Jana', lastName: 'Nováková' }) },
    ...over,
  };
  const push = { notifyUsers: vi.fn().mockResolvedValue({ sent: 1 }) };
  return { svc: new LostFoundService(prisma as never, push as never), prisma, push };
}

describe('LostFoundService', () => {
  it('tréner pridá nález pre svoje družstvo: push dostanú rodičia a hráči družstva (nie autor)', async () => {
    const { svc, prisma, push } = setup();
    const r = await svc.create({ title: ' Bunda ', photoDataUrl: PHOTO, teamId: 't1' }, user('COACH', 't1', 'coach1'));
    expect(prisma.lostItem.create.mock.calls[0]![0].data).toMatchObject({ title: 'Bunda', teamId: 't1', createdById: 'coach1', photoDataUrl: PHOTO });
    expect(prisma.member.findMany.mock.calls[0]![0].where.memberships.some).toMatchObject({ seasonId: 's1', leftAt: null, teamId: 't1' });
    expect(push.notifyUsers.mock.calls[0]![0].sort()).toEqual(['p1', 'p2', 'pl1']);
    expect(r.notified).toBe(3);
  });

  it('tréner nesmie cudzie družstvo ani „celý klub"; rodič nesmie pridať', async () => {
    const { svc } = setup();
    await expect(svc.create({ title: 'Fľaša', teamId: 'iny' }, user('COACH', 't1'))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.create({ title: 'Fľaša' }, user('COACH', 't1'))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.create({ title: 'Fľaša' }, user('PARENT'))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('vedenie môže celý klub; validuje názov a fotku', async () => {
    const { svc, prisma } = setup();
    await svc.create({ title: 'Fľaša' }, user('MANAGER'));
    expect(prisma.member.findMany.mock.calls[0]![0].where.memberships.some).not.toHaveProperty('teamId');
    await expect(svc.create({ title: 'x' }, user('ADMIN'))).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.create({ title: 'Fľaša', photoDataUrl: 'http://evil/x.png' }, user('ADMIN'))).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rodič vidí nálezy svojich družstiev a celého klubu; tréner všetko', async () => {
    const a = setup();
    await a.svc.list(user('PARENT'));
    const where = a.prisma.lostItem.findMany.mock.calls[0]![0].where;
    expect(where.AND[1]).toEqual({ OR: [{ teamId: null }, { teamId: { in: ['t1'] } }] });
    const b = setup();
    await b.svc.list(user('COACH', 't1'));
    expect(b.prisma.lostItem.findMany.mock.calls[0]![0].where.AND[1]).toEqual({});
  });

  it('„Je to naše": zapíše prihlásenie, nastaví CLAIMED a upozorní autora', async () => {
    const { svc, prisma, push } = setup();
    await svc.claim('i1', ' Je to Šimonova ', user('PARENT', null, 'p1'));
    expect(prisma.lostItemClaim.upsert.mock.calls[0]![0].create).toMatchObject({ itemId: 'i1', userId: 'p1', note: 'Je to Šimonova' });
    expect(prisma.lostItem.update).toHaveBeenCalledWith({ where: { id: 'i1' }, data: { status: 'CLAIMED' } });
    expect(push.notifyUsers.mock.calls[0]![0]).toEqual(['coach1']);
  });

  it('rodič z iného družstva nemôže; vyzdvihnutú vec sa nedá prihlásiť', async () => {
    const a = setup({ teamMembership: { findMany: vi.fn().mockResolvedValue([{ teamId: 'ine' }]) } });
    await expect(a.svc.claim('i1', null, user('PARENT'))).rejects.toBeInstanceOf(ForbiddenException);
    const b = setup();
    b.prisma.lostItem.findUnique.mockResolvedValue({ id: 'i1', isDemo: false, status: 'PICKED_UP', teamId: 't1', createdById: 'x' });
    await expect(b.svc.claim('i1', null, user('PARENT'))).rejects.toBeInstanceOf(BadRequestException);
  });

  it('vybaviť/zmazať smie vedenie, autor a tréner družstva; rodič nie', async () => {
    const a = setup();
    await a.svc.pickUp('i1', user('COACH', 't1', 'iny'), new Date('2026-12-15T10:00:00Z'));
    expect(a.prisma.lostItem.update.mock.calls[0]![0].data).toMatchObject({ status: 'PICKED_UP', pickedUpAt: new Date('2026-12-15T10:00:00Z') });
    await expect(setup().svc.pickUp('i1', user('PARENT'))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(setup().svc.remove('i1', user('COACH', 'ine', 'iny'))).rejects.toBeInstanceOf(ForbiddenException);
    const b = setup();
    await b.svc.remove('i1', user('MANAGER'));
    expect(b.prisma.lostItem.delete).toHaveBeenCalledWith({ where: { id: 'i1' } });
  });
});
