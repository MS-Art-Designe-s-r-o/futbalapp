import { describe, expect, it, vi } from 'vitest';
import { EventNotifyService } from './event-notify.service';

const future = new Date(Date.now() + 7 * 86_400_000);
const event = { id: 'e1', type: 'TRAINING', teamId: 't1', title: 'Tréning U10', startAt: future, endAt: null, location: 'Umelka' };

function make() {
  const prisma = {
    member: {
      findMany: vi.fn(async () => [
        { user: null, guardians: [{ user: { id: 'g1', email: 'Rodic@Example.com' } }, { user: { id: 'g2', email: 'druhy@example.com' } }] },
        // druhý hráč má toho istého rodiča — musí sa započítať raz
        { user: { id: 'pl1', email: null }, guardians: [{ user: { id: 'g1', email: 'rodic@example.com' } }] },
      ]),
    },
    userRole: { findMany: vi.fn(async () => [{ userId: 'c1', user: { email: 'tréner@example.com' } }]) },
    user: { findUnique: vi.fn(async () => ({ email: 'tréner@example.com' })) },
    team: { findMany: vi.fn(async () => []) },
    match: { findUnique: vi.fn(async () => null) },
  };
  const push = { notifyUsers: vi.fn(async () => ({ sent: 1 })) };
  const email = { send: vi.fn(async () => ({ sent: true })) };
  return { prisma, push, email, service: new EventNotifyService(prisma as never, push as never, email as never) };
}

describe('EventNotifyService', () => {
  it('audience: hráči, rodičia a tréneri bez duplicít', async () => {
    const { service } = make();
    const a = await service.audience(event);
    expect(a.userIds.sort()).toEqual(['c1', 'g1', 'g2', 'pl1']);
    expect(a.emails.sort()).toEqual(['druhy@example.com', 'rodic@example.com', 'tréner@example.com']);
  });

  it('zmena: push aj e-mail každému zvlášť, autor zmeny sa nenotifikuje', async () => {
    const { service, push, email } = make();
    await service.changed(event, ['Miesto: A → B'], { actorId: 'c1' });
    expect(push.notifyUsers).toHaveBeenCalledTimes(1);
    const [ids, msg] = push.notifyUsers.mock.calls[0] as unknown as [string[], { title: string; data: { type: string } }];
    expect(ids).not.toContain('c1');
    expect(msg.title).toBe('Zmena: Tréning U10');
    expect(msg.data.type).toBe('event-changed');
    expect(email.send).toHaveBeenCalledTimes(2); // autorov e-mail vynechaný
    expect(email.send.mock.calls.every((c) => (c[0] as string[]).length === 1)).toBe(true);
  });

  it('zrušenie použije vopred zistených príjemcov', async () => {
    const { service, push, email } = make();
    await service.cancelled(event, { userIds: ['g1'], emails: ['rodic@example.com'] });
    expect(push.notifyUsers).toHaveBeenCalledWith(['g1'], expect.objectContaining({ title: 'Zrušené: Tréning U10' }));
    expect(email.send).toHaveBeenCalledTimes(1);
  });

  it('minulá udalosť ani prázdna zmena nič neposielajú', async () => {
    const { service, push, email } = make();
    await service.changed({ ...event, startAt: new Date(Date.now() - 86_400_000) }, ['Miesto: A → B']);
    await service.changed(event, []);
    await service.cancelled({ ...event, startAt: new Date(Date.now() - 86_400_000) }, { userIds: ['g1'], emails: ['x@y.sk'] });
    expect(push.notifyUsers).not.toHaveBeenCalled();
    expect(email.send).not.toHaveBeenCalled();
  });
});
