import { describe, expect, it, vi } from 'vitest';
import { JerseyRequestService } from './jersey-request.service';

const NOW = new Date('2026-12-14T10:00:00Z');
const kid = (id: string, extra: Record<string, unknown> = {}) => ({
  id, firstName: id, jerseyRequestedAt: null, userId: null,
  guardians: [{ userId: `p-${id}`, user: { email: `${id}@x.sk` } }], ...extra,
});

function setup(members: unknown[]) {
  const prisma = {
    season: { findFirst: vi.fn().mockResolvedValue({ id: 's1' }) },
    member: { findMany: vi.fn().mockResolvedValue(members), updateMany: vi.fn().mockResolvedValue({}) },
  };
  const push = { notifyUsers: vi.fn().mockResolvedValue({ sent: 1 }) };
  const email = { send: vi.fn().mockResolvedValue({ sent: true }) };
  return { svc: new JerseyRequestService(prisma as never, push as never, email as never), prisma, push, email };
}
const admin = { id: 'a', isDemo: false, roles: [{ role: 'ADMIN', teamId: null }] } as never;
const coach = { id: 'c', isDemo: false, roles: [{ role: 'COACH', teamId: 't1' }] } as never;

describe('JerseyRequestService', () => {
  it('všetci: len hráči bez čísla, push + e-mail osobitne pre každé dieťa, zapíše čas žiadosti', async () => {
    const { svc, prisma, push, email } = setup([kid('Adam'), kid('Eva')]);
    const r = await svc.send({ scope: 'all' }, admin, NOW);
    expect(prisma.member.findMany.mock.calls[0]![0].where).toMatchObject({ jerseyNumber: null, isDemo: false, status: 'ACTIVE' });
    expect(r).toMatchObject({ members: 2, pushUsers: 2, emailsSent: 2, sent: true });
    expect(push.notifyUsers).toHaveBeenCalledTimes(2);
    expect(email.send.mock.calls[0]![0]).toEqual(['adam@x.sk']);
    expect(String(email.send.mock.calls[0]![2])).toContain('/portal/cislo-dresu');
    expect(prisma.member.updateMany).toHaveBeenCalledWith({ where: { id: { in: ['Adam', 'Eva'] } }, data: { jerseyRequestedAt: NOW } });
  });

  it('nedávno oslovených (do 3 dní) preskočí, force ich pošle; bez adresáta preskočí', async () => {
    const recent = kid('Recent', { jerseyRequestedAt: new Date('2026-12-13T10:00:00Z') });
    const none = kid('None', { guardians: [], userId: null });
    const a = await setup([recent, none, kid('Ok')]).svc.send({ scope: 'all' }, admin, NOW);
    expect(a).toMatchObject({ members: 1, skippedRecent: 1, noRecipient: 1 });
    const b = await setup([recent]).svc.send({ scope: 'all', force: true }, admin, NOW);
    expect(b.members).toBe(1);
  });

  it('dryRun nič neposiela ani nezapisuje', async () => {
    const { svc, prisma, push, email } = setup([kid('Adam')]);
    const r = await svc.send({ scope: 'all', dryRun: true }, admin, NOW);
    expect(r).toMatchObject({ members: 1, sent: false });
    expect(push.notifyUsers).not.toHaveBeenCalled();
    expect(email.send).not.toHaveBeenCalled();
    expect(prisma.member.updateMany).not.toHaveBeenCalled();
  });

  it('includeWithNumber a vybraní hráči nefiltrujú podľa čísla', async () => {
    const a = setup([kid('A')]);
    await a.svc.send({ scope: 'all', includeWithNumber: true }, admin, NOW);
    expect(a.prisma.member.findMany.mock.calls[0]![0].where).not.toHaveProperty('jerseyNumber');
    const b = setup([kid('A')]);
    await b.svc.send({ scope: 'members', memberIds: ['A'] }, admin, NOW);
    expect(b.prisma.member.findMany.mock.calls[0]![0].where.id).toEqual({ in: ['A'] });
  });

  it('tréner: len vlastné družstvá; cudzie družstvo → nikto', async () => {
    const a = setup([kid('A')]);
    await a.svc.send({ scope: 'all' }, coach, NOW);
    expect(a.prisma.member.findMany.mock.calls[0]![0].where.memberships.some.teamId).toEqual({ in: ['t1'] });
    const b = setup([kid('A')]);
    const r = await b.svc.send({ scope: 'team', teamId: 'iny' }, coach, NOW);
    expect(r.members).toBe(0);
    expect(b.prisma.member.findMany).not.toHaveBeenCalled();
  });
});
