import { describe, expect, it, vi } from 'vitest';
import { GreetingsService } from './greetings.service';

const parent = { id: 'u1', email: 'rodic@x.sk', isDemo: false };
const kid = { id: 'm1', firstName: 'Marek', lastName: 'Novák', sex: 'M', birthDate: new Date('2017-04-25T00:00:00Z'), user: null, guardians: [{ user: parent }] };
const adult = { id: 'm2', firstName: 'Peter', lastName: 'Starý', sex: 'M', birthDate: new Date('2001-01-10T00:00:00Z'), user: { id: 'u2', email: 'p@x.sk', isDemo: false }, guardians: [] };

function make(members: unknown[], logFails = false) {
  const prisma = {
    member: { findMany: vi.fn(async () => members) },
    greetingLog: { create: vi.fn(async () => { if (logFails) throw new Error('P2002'); return {}; }) },
  };
  const push = { notifyUsers: vi.fn(async () => ({ sent: 1 })) };
  const email = { send: vi.fn(async () => ({ sent: true })) };
  return { prisma, push, email, svc: new GreetingsService(prisma as never, push as never, email as never) };
}
const day = (s: string) => new Date(`${s}T00:00:00Z`);

describe('GreetingsService', () => {
  it('dieťa má narodeniny → gratulácia ide rodičovi (push + e-mail)', async () => {
    const { svc, push, email } = make([kid, adult]);
    const res = await svc.run(day('2026-04-25'));
    expect(res.sent).toBe(1);
    expect(push.notifyUsers).toHaveBeenCalledWith(['u1'], expect.objectContaining({ title: expect.stringContaining('narodeniny') }));
    expect(email.send).toHaveBeenCalledWith(['rodic@x.sk'], expect.stringContaining('narodeniny'), expect.stringContaining('Vážení rodičia'));
  });
  it('narodeniny majú prednosť pred meninami v ten istý deň (Marek 25. 4. = meniny aj narodeniny)', async () => {
    const { svc } = make([kid]);
    const plan = await svc.plan(day('2026-04-25'));
    expect(plan).toHaveLength(1);
    expect(plan[0]!.kind).toBe('BIRTHDAY');
  });
  it('meniny v iný deň než narodeniny; dospelý dostane gratuláciu sám', async () => {
    const { svc } = make([kid, adult]);
    const plan = await svc.plan(day('2026-06-29')); // Peter
    expect(plan.map((p) => [p.memberName, p.kind, p.recipients.map((r) => r.userId)])).toEqual([['Peter Starý', 'NAMEDAY', ['u2']]]);
  });
  it('už odoslané (unikátny kľúč) sa nepošle znova', async () => {
    const { svc, push } = make([kid], true);
    const res = await svc.run(day('2026-04-25'));
    expect(res).toEqual({ sent: 0, skipped: 1 });
    expect(push.notifyUsers).not.toHaveBeenCalled();
  });
  it('bez príjemcu sa nič neodosiela', async () => {
    const { svc, push } = make([{ ...kid, guardians: [] }]);
    expect((await svc.run(day('2026-04-25'))).sent).toBe(0);
    expect(push.notifyUsers).not.toHaveBeenCalled();
  });
});

describe('calendar (kalendár narodenín a meniny)', () => {
  const mk = (isStaffUser: boolean) => {
    const prisma = {
      season: { findFirst: vi.fn(async () => ({ id: 's1' })) },
      teamMembership: {
        findMany: vi.fn(async () => [
          { memberId: 'm1', teamId: 't1', team: { name: 'U11' } },
          { memberId: 'm2', teamId: 't2', team: { name: 'U15A' } },
        ]),
      },
      member: {
        findMany: vi.fn(async (a: { where: { OR?: unknown } }) =>
          a.where.OR ? [{ id: 'mine' }] : [
            { id: 'm1', firstName: 'Marek', birthDate: new Date('2017-12-02T00:00:00Z') },
            { id: 'm2', firstName: 'Dana', birthDate: new Date('2010-05-05T00:00:00Z') },
          ],
        ),
      },
    };
    const svc = new GreetingsService(prisma as never, {} as never, {} as never);
    const user = { id: 'u', roles: isStaffUser ? [{ role: 'ADMIN', teamId: null }] : [{ role: 'COACH', teamId: 't1' }] } as never;
    return { svc, user };
  };
  it('vedenie vidí všetkých; len krstné meno, druh a družstvo (bez veku)', async () => {
    const { svc, user } = mk(true);
    expect(await svc.calendar(user, day('2026-12-01'), day('2026-12-31'))).toEqual([
      { date: '2026-12-02', kind: 'BIRTHDAY', firstName: 'Marek', teamName: 'U11' },
    ]);
    expect(await svc.calendar(user, day('2026-04-01'), day('2026-04-30'))).toEqual([
      { date: '2026-04-16', kind: 'NAMEDAY', firstName: 'Dana', teamName: 'U15A' },
      { date: '2026-04-25', kind: 'NAMEDAY', firstName: 'Marek', teamName: 'U11' },
    ]);
  });
  it('zvolená skupina: len jej členovia', async () => {
    const { svc, user } = mk(true);
    expect(await svc.calendar(user, day('2026-04-01'), day('2026-04-30'), 't2')).toEqual([
      { date: '2026-04-16', kind: 'NAMEDAY', firstName: 'Dana', teamName: 'U15A' },
    ]);
  });
  it('tréner vidí len hráčov svojho družstva', async () => {
    const { svc, user } = mk(false);
    const r = await svc.calendar(user, day('2026-04-01'), day('2026-04-30'));
    expect(r).toEqual([{ date: '2026-04-25', kind: 'NAMEDAY', firstName: 'Marek', teamName: 'U11' }]);
  });
});
