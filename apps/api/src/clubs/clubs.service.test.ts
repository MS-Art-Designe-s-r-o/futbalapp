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
