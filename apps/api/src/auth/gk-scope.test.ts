import { describe, expect, it, vi } from 'vitest';
import { EventsService } from '../events/events.service';
import { MembersService } from '../members/members.service';

// tímy: t1 = U10 (bežné), g1 = U10 Brankári, g9 = U15 Brankári (cudzia kategória), t9 = U15 (cudzie bežné)
const GK = new Set(['g1', 'g9']);
function prismaMock(member: Record<string, unknown> = {}) {
  return {
    team: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => ({ isGoalkeeperGroup: GK.has(where.id) })),
      // „má používateľ aspoň jedno bežné družstvo v scope?“
      findMany: vi.fn(async ({ where }: { where: { id: { in: string[] }; isGoalkeeperGroup: boolean } }) =>
        where.id.in.filter((id) => GK.has(id) === !where.isGoalkeeperGroup).map((id) => ({ id })),
      ),
    },
    teamMembership: { count: vi.fn(async () => 0) },
    member: { findUnique: vi.fn(async () => member) },
  };
}
const regularCoach = { id: 'c', isDemo: false, roles: [{ role: 'COACH', teamId: 't1' }, { role: 'COACH', teamId: 'g1' }] } as never;
const gkCoach = { id: 'k', isDemo: false, roles: [{ role: 'GK_COACH', teamId: null }, { role: 'COACH', teamId: 'g1' }, { role: 'COACH', teamId: 'g9' }] } as never;
const gkCoachNoRows = { id: 'k2', isDemo: false, roles: [{ role: 'GK_COACH', teamId: null }] } as never;
const admin = { id: 'a', isDemo: false, roles: [{ role: 'ADMIN', teamId: null }] } as never;

describe('tréningy: kto smie spravovať ktoré družstvo', () => {
  const ev = (p = prismaMock()) => new EventsService(p as never, {} as never, {} as never, {} as never);
  it('tréner bežného družstva: svoje družstvo, ale aj brankárske skupiny (aj cudzej kategórie)', async () => {
    const s = ev();
    expect(await s.canManage(regularCoach, 't1')).toBe(true);
    expect(await s.canManage(regularCoach, 'g1')).toBe(true);
    expect(await s.canManage(regularCoach, 'g9')).toBe(true);
    expect(await s.canManage(regularCoach, 't9')).toBe(false);
  });
  it('tréner brankárov: len skupiny Brankári, nie bežné tréningy (ani bez riadkov v scope)', async () => {
    const s = ev();
    for (const u of [gkCoach, gkCoachNoRows]) {
      expect(await s.canManage(u, 'g1')).toBe(true);
      expect(await s.canManage(u, 'g9')).toBe(true);
      expect(await s.canManage(u, 't1')).toBe(false);
      expect(await s.canManage(u, 't9')).toBe(false);
    }
  });
  it('vedenie smie všetko', async () => {
    expect(await ev().canManage(admin, 't9')).toBe(true);
  });
});

describe('hráči: kto smie otvoriť/upraviť', () => {
  const mem = (p: ReturnType<typeof prismaMock>) => new MembersService(p as never, {} as never, {} as never, {} as never, {} as never);
  it('tréner bežného družstva smie brankára mimo svojho družstva, bežného hráča mimo družstva nie', async () => {
    expect(await mem(prismaMock({ isGoalkeeper: true, position: null, position2: null })).canCoachAccessMember('m1', regularCoach)).toBe(true);
    expect(await mem(prismaMock({ isGoalkeeper: false, position: 'GK', position2: null })).canCoachAccessMember('m1', regularCoach)).toBe(true);
    expect(await mem(prismaMock({ isGoalkeeper: false, position: 'ST', position2: null })).canCoachAccessMember('m1', regularCoach)).toBe(false);
  });
  it('tréner brankárov smie len brankárov, nie hráčov, ktorí nie sú brankári', async () => {
    expect(await mem(prismaMock({ isGoalkeeper: true, position: null, position2: null })).canCoachAccessMember('m1', gkCoach)).toBe(true);
    expect(await mem(prismaMock({ isGoalkeeper: false, position: 'CB', position2: null })).canCoachAccessMember('m1', gkCoach)).toBe(false);
    expect(await mem(prismaMock({ isGoalkeeper: false, position: 'CB', position2: null })).canCoachAccessMember('m1', gkCoachNoRows)).toBe(false);
  });
  it('vlastný hráč tréner družstva ostáva prístupný a vedenie smie všetko', async () => {
    const p = prismaMock({ isGoalkeeper: false, position: 'CB', position2: null });
    p.teamMembership.count = vi.fn(async () => 1);
    expect(await mem(p).canCoachAccessMember('m1', regularCoach)).toBe(true);
    expect(await mem(prismaMock()).canCoachAccessMember('m1', admin)).toBe(true);
  });
});
