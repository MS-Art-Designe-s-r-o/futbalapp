import { describe, expect, it, vi } from 'vitest';
import { AppNewsService } from './app-news.service';

function make() {
  const prisma = {
    appNews: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'n1', ...data })),
      findMany: vi.fn(async () => [{ id: 'n1' }, { id: 'n2' }]),
      findUnique: vi.fn(async () => ({ id: 'n1', title: 'Novinka', publishedAt: null })),
      update: vi.fn(async () => ({})),
    },
    appNewsView: { createMany: vi.fn(async () => ({ count: 2 })) },
    user: { findMany: vi.fn(async () => [{ id: 'u1' }, { id: 'u2' }]) },
  };
  const push = { notifyUsers: vi.fn(async () => ({ sent: 2 })) };
  return { prisma, push, svc: new AppNewsService(prisma as never, push as never) };
}
const admin = { id: 'a1', email: 'a@x', roles: [{ role: 'ADMIN' as const, teamId: null }], isDemo: false };

describe('AppNewsService', () => {
  it('odmietne prázdny názov a odkaz bez http(s)', async () => {
    const { svc } = make();
    await expect(svc.create({ title: '  ' }, admin)).rejects.toThrow('názov');
    await expect(svc.create({ title: 'X', videoUrl: 'javascript:alert(1)' }, admin)).rejects.toThrow('http');
  });
  it('vytvorí novinku ako koncept', async () => {
    const { svc, prisma } = make();
    await svc.create({ title: ' Nová funkcia ', body: 'Popis', videoUrl: 'https://youtu.be/x' }, admin);
    expect(prisma.appNews.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ title: 'Nová funkcia', videoUrl: 'https://youtu.be/x', createdById: 'a1' }) }),
    );
  });
  it('označí všetky nevidené novinky ako videné', async () => {
    const { svc, prisma } = make();
    await svc.markAllSeen(admin);
    expect(prisma.appNewsView.createMany).toHaveBeenCalledWith({
      data: [{ newsId: 'n1', userId: 'a1' }, { newsId: 'n2', userId: 'a1' }],
      skipDuplicates: true,
    });
  });
  it('zverejnenie pošle push všetkým používateľom, bez notify nie', async () => {
    const a = make();
    expect(await a.svc.publish('n1', true)).toEqual({ published: true, notified: 2 });
    expect(a.push.notifyUsers).toHaveBeenCalledWith(['u1', 'u2'], expect.objectContaining({ body: 'Novinka' }));
    const b = make();
    await b.svc.publish('n1', false);
    expect(b.push.notifyUsers).not.toHaveBeenCalled();
  });
});

describe('novinky len pre trénerov', () => {
  const member = { id: 'p1', email: 'p@x', roles: [{ role: 'PARENT' as const, teamId: null }], isDemo: false };
  const coach = { id: 'c1', email: 'c@x', roles: [{ role: 'COACH' as const, teamId: 't1' }], isDemo: false };

  it('create uloží príznak coachesOnly', async () => {
    const { svc, prisma } = make();
    await svc.create({ title: 'Pre trénerov', coachesOnly: true }, admin);
    expect(prisma.appNews.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ coachesOnly: true }) }));
    await svc.create({ title: 'Pre všetkých' }, admin);
    expect(prisma.appNews.create).toHaveBeenLastCalledWith(expect.objectContaining({ data: expect.objectContaining({ coachesOnly: false }) }));
  });
  it('rodič má v zozname filter coachesOnly: false, tréner nie', async () => {
    const { svc, prisma } = make();
    prisma.appNews.findMany = vi.fn(async () => []) as never;
    await svc.list(member);
    expect(prisma.appNews.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: { publishedAt: { not: null }, coachesOnly: false } }));
    await svc.list(coach);
    expect(prisma.appNews.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: { publishedAt: { not: null } } }));
  });
  it('push o novinke pre trénerov ide len používateľom s rolou trénera', async () => {
    const { svc, prisma } = make();
    prisma.appNews.findUnique = vi.fn(async () => ({ id: 'n1', title: 'T', publishedAt: null, coachesOnly: true })) as never;
    await svc.publish('n1', true);
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isDemo: false, roles: { some: { role: { in: ['COACH', 'GK_COACH'] } } } } }),
    );
  });
  it('rodič nemôže označiť novinku pre trénerov (404)', async () => {
    const find = vi.fn(async () => ({ id: 'n1', publishedAt: new Date(), coachesOnly: true }));
    const svc = new AppNewsService({ appNews: { findUnique: find }, appNewsView: { createMany: vi.fn() } } as never, {} as never);
    await expect(svc.markSeen('n1', member as never)).rejects.toThrow('neexistuje');
  });
});

describe('markSeen (detail novinky)', () => {
  it('označí zverejnenú novinku ako videnú; koncept alebo neexistujúcu odmietne', async () => {
    const create = vi.fn(async () => ({ count: 1 }));
    const find = vi.fn(async ({ where }: { where: { id: string } }) =>
      where.id === 'n1' ? { id: 'n1', publishedAt: new Date() } : where.id === 'draft' ? { id: 'draft', publishedAt: null } : null,
    );
    const svc = new AppNewsService({ appNews: { findUnique: find }, appNewsView: { createMany: create } } as never, {} as never);
    const user = { id: 'u1', roles: [] } as never;
    await expect(svc.markSeen('n1', user)).resolves.toEqual({ marked: 1 });
    expect(create).toHaveBeenCalledWith({ data: [{ newsId: 'n1', userId: 'u1' }], skipDuplicates: true });
    await expect(svc.markSeen('draft', user)).rejects.toMatchObject({ status: 404 });
    await expect(svc.markSeen('zzz', user)).rejects.toMatchObject({ status: 404 });
  });
});
