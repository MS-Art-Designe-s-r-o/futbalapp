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
