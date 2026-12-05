import { describe, expect, it, vi } from 'vitest';
import { ClubsService } from './clubs.service';

function make(club: { name: string; logoUrl: string | null }) {
  const prisma = {
    club: { upsert: vi.fn(async () => club) },
    tournamentParticipant: { updateMany: vi.fn(async () => ({ count: 2 })) },
    match: { updateMany: vi.fn(async () => ({ count: 3 })) },
  };
  return { prisma, svc: new ClubsService(prisma as never) };
}

describe('ClubsService: loga klubov', () => {
  it('po doplnení loga klubu ho doplní do turnajov a zápasov, kde chýbalo', async () => {
    const { svc, prisma } = make({ name: 'KAC Košice', logoUrl: 'https://fkknv.sk/logos/clubs/kac-kosice.png' });
    await svc.create({ name: 'KAC Košice', logoUrl: 'https://fkknv.sk/logos/clubs/kac-kosice.png' });
    expect(prisma.tournamentParticipant.updateMany).toHaveBeenCalledWith({
      where: { logoUrl: null, clubName: { equals: 'KAC Košice', mode: 'insensitive' } },
      data: { logoUrl: 'https://fkknv.sk/logos/clubs/kac-kosice.png' },
    });
    expect(prisma.match.updateMany).toHaveBeenCalledWith({
      where: { opponentLogo: null, opponent: { equals: 'KAC Košice', mode: 'insensitive' } },
      data: { opponentLogo: 'https://fkknv.sk/logos/clubs/kac-kosice.png' },
    });
  });
  it('klub bez loga nič nedopĺňa', async () => {
    const { svc, prisma } = make({ name: 'FK Test', logoUrl: null });
    await svc.create({ name: 'FK Test' });
    expect(prisma.tournamentParticipant.updateMany).not.toHaveBeenCalled();
    expect(prisma.match.updateMany).not.toHaveBeenCalled();
  });
});

describe('ClubsService.setLogo', () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);
  function setup(existing: { id: string; name: string; logoUrl: string | null } | null) {
    const prisma = {
      club: {
        findFirst: vi.fn(async () => existing),
        create: vi.fn(async ({ data }: { data: { name: string } }) => ({ id: 'new1', name: data.name, logoUrl: null })),
        update: vi.fn(async ({ where, data }: { where: { id: string }; data: { logoUrl: string } }) => ({ id: where.id, name: existing?.name ?? 'FK Nový', logoUrl: data.logoUrl })),
      },
      clubLogo: { upsert: vi.fn(async () => ({})) },
      tournamentParticipant: { updateMany: vi.fn(async () => ({ count: 1 })) },
      match: { updateMany: vi.fn(async () => ({ count: 2 })) },
    };
    return { prisma, svc: new ClubsService(prisma as never) };
  }

  it('založí klub podľa mena, uloží obrázok a doplní logo do turnajov a zápasov', async () => {
    const { svc, prisma } = setup(null);
    const club = await svc.setLogo(' FK Nový ', { buffer: png, size: png.length }, false);
    expect(prisma.club.create).toHaveBeenCalledWith({ data: { name: 'FK Nový' } });
    expect(prisma.clubLogo.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { clubId: 'new1' } }));
    expect(club.logoUrl).toMatch(/^https:\/\/api\.fkknv\.sk\/api\/v1\/clubs\/new1\/logo\?v=\d+$/);
    expect(prisma.tournamentParticipant.updateMany).toHaveBeenCalled();
    expect(prisma.match.updateMany).toHaveBeenCalled();
  });
  it('odmietne súbor, ktorý nie je PNG/JPG/WebP, aj príliš veľký súbor', async () => {
    const { svc } = setup(null);
    await expect(svc.setLogo('FK X', { buffer: Buffer.from('<svg onload=alert(1)></svg>'), size: 30 }, false)).rejects.toThrow('PNG');
    await expect(svc.setLogo('FK X', { buffer: Buffer.concat([png, Buffer.alloc(1_600_000)]), size: 1_600_048 }, false)).rejects.toThrow('veľké');
    await expect(svc.setLogo('  ', { buffer: png, size: png.length }, false)).rejects.toThrow('názov');
  });
  it('tréner nesmie prepísať existujúce logo, vedenie áno', async () => {
    const existing = { id: 'c1', name: 'FK Starý', logoUrl: 'https://x/logo' };
    await expect(setup(existing).svc.setLogo('FK Starý', { buffer: png, size: png.length }, false)).rejects.toThrow('už logo má');
    const { svc, prisma } = setup(existing);
    await svc.setLogo('FK Starý', { buffer: png, size: png.length }, true);
    expect(prisma.clubLogo.upsert).toHaveBeenCalled();
  });
});

describe('ClubsService: správa klubov v Nastaveniach', () => {
  function mk(over: Record<string, unknown> = {}) {
    const prisma = {
      club: {
        findUnique: vi.fn(async () => ({ id: 'c1', name: 'FK Starý', logoUrl: 'https://x/old' })),
        findFirst: vi.fn(async () => null),
        update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'c1', name: 'FK Starý', logoUrl: null, ...data })),
        delete: vi.fn(async () => ({})),
      },
      clubLogo: { deleteMany: vi.fn(async () => ({ count: 1 })), upsert: vi.fn(async () => ({})) },
      tournamentParticipant: { updateMany: vi.fn(async () => ({ count: 1 })) },
      match: { updateMany: vi.fn(async () => ({ count: 2 })) },
      $transaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
      $executeRaw: vi.fn(async () => 1),
      ...over,
    };
    return { prisma, svc: new ClubsService(prisma as never) };
  }
  it('premenovanie zmení názov v registri, zápasoch, turnajoch aj v názvoch udalostí', async () => {
    const { svc, prisma } = mk();
    const c = await svc.rename('c1', '  FK Nový  ');
    expect(c.name).toBe('FK Nový');
    expect(prisma.match.updateMany).toHaveBeenCalledWith({ where: { opponent: { equals: 'FK Starý', mode: 'insensitive' } }, data: { opponent: 'FK Nový' } });
    expect(prisma.tournamentParticipant.updateMany).toHaveBeenCalledWith({ where: { clubName: { equals: 'FK Starý', mode: 'insensitive' } }, data: { clubName: 'FK Nový' } });
    expect(prisma.$executeRaw).toHaveBeenCalled();
  });
  it('premenovanie odmietne prázdny a už existujúci názov', async () => {
    await expect(mk().svc.rename('c1', '   ')).rejects.toThrow('názov');
    const { svc } = mk({ club: { findUnique: vi.fn(async () => ({ id: 'c1', name: 'FK Starý', logoUrl: null })), findFirst: vi.fn(async () => ({ id: 'c2', name: 'FK Nový' })) } });
    await expect(svc.rename('c1', 'fk nový')).rejects.toThrow('už existuje');
  });
  it('odstránenie loga vymaže obrázok, logo klubu aj kópie v zápasoch a turnajoch', async () => {
    const { svc, prisma } = mk();
    await svc.removeLogo('c1');
    expect(prisma.clubLogo.deleteMany).toHaveBeenCalledWith({ where: { clubId: 'c1' } });
    expect(prisma.club.update).toHaveBeenCalledWith({ where: { id: 'c1' }, data: { logoUrl: null } });
    expect(prisma.match.updateMany).toHaveBeenCalledWith({ where: { opponent: { equals: 'FK Starý', mode: 'insensitive' } }, data: { opponentLogo: null } });
  });
  it('zámena loga vedením prepíše aj kópie v zápasoch (nielen prázdne)', async () => {
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);
    const { svc, prisma } = mk({ club: { findFirst: vi.fn(async () => ({ id: 'c1', name: 'FK Starý', logoUrl: 'https://x/old' })), update: vi.fn(async ({ data }: { data: { logoUrl: string } }) => ({ id: 'c1', name: 'FK Starý', logoUrl: data.logoUrl })) } });
    await svc.setLogo('FK Starý', { buffer: png, size: png.length }, true);
    const call = prisma.match.updateMany.mock.calls[0]![0] as { where: Record<string, unknown> };
    expect(call.where).toEqual({ opponent: { equals: 'FK Starý', mode: 'insensitive' } }); // bez podmienky „iba prázdne“
  });
});
