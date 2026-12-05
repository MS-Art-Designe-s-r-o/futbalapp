import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ClubsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.club.findMany({ orderBy: { name: 'asc' } });
  }

  /** Vytvorí/aktualizuje klub podľa mena (idempotentne). */
  async create(input: { name: string; logoUrl?: string | null; sportnetDomain?: string | null }) {
    const name = input.name.trim();
    const club = await this.prisma.club.upsert({
      where: { name },
      create: { name, logoUrl: input.logoUrl ?? undefined, sportnetDomain: input.sportnetDomain ?? undefined },
      update: {
        logoUrl: input.logoUrl ?? undefined,
        sportnetDomain: input.sportnetDomain ?? undefined,
      },
    });
    if (club.logoUrl) await this.fillMissingLogos(club.name, club.logoUrl);
    return club;
  }

  /**
   * Logo sa pri pridaní klubu do turnaja/zápasu kopíruje do záznamu. Keď sa logo klubu doplní neskôr,
   * doplní sa aj do už vytvorených turnajov a zápasov, kde chýbalo (existujúce loga sa neprepisujú).
   */
  async fillMissingLogos(clubName: string, logoUrl: string) {
    const [participants, matches] = await Promise.all([
      this.prisma.tournamentParticipant.updateMany({
        where: { logoUrl: null, clubName: { equals: clubName, mode: 'insensitive' } },
        data: { logoUrl },
      }),
      this.prisma.match.updateMany({
        where: { opponentLogo: null, opponent: { equals: clubName, mode: 'insensitive' } },
        data: { opponentLogo: logoUrl },
      }),
    ]);
    return { participants: participants.count, matches: matches.count };
  }

  /** Verejná adresa API (pre odkaz na nahraté logo, ktorý sa kopíruje do zápasov a turnajov). */
  private publicApiUrl(): string {
    return (process.env.PUBLIC_API_URL ?? 'https://api.fkknv.sk/api/v1').replace(/\/+$/, '');
  }

  /** Rozpozná formát obrázka podľa hlavičky súboru (nespoliehame sa na typ od klienta). */
  private sniffImageType(b: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
    if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (b.length > 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
    return null;
  }

  /**
   * Nahrá logo klubu (zakladá klub podľa mena, ak ešte nie je v registri) a doplní ho do turnajov a zápasov, kde chýbalo.
   * Klub, ktorý už logo má, smie prepísať len vedenie; tréner len dopĺňa chýbajúce.
   */
  async setLogo(name: string, file: { buffer: Buffer; size: number }, staff: boolean) {
    const trimmed = name?.trim();
    if (!trimmed) throw new BadRequestException('Chýba názov klubu');
    if (!file?.buffer?.length) throw new BadRequestException('Chýba súbor s logom');
    if (file.buffer.length > 1_500_000) throw new BadRequestException('Logo je príliš veľké (max 1,5 MB)');
    const mimeType = this.sniffImageType(file.buffer);
    if (!mimeType) throw new BadRequestException('Logo musí byť obrázok PNG, JPG alebo WebP');

    let club = await this.prisma.club.findFirst({ where: { name: { equals: trimmed, mode: 'insensitive' } } });
    if (club?.logoUrl && !staff) throw new ForbiddenException('Tento klub už logo má; zmeniť ho môže len vedenie klubu');
    const hadLogo = !!club?.logoUrl;
    if (!club) club = await this.prisma.club.create({ data: { name: trimmed } });

    await this.prisma.clubLogo.upsert({
      where: { clubId: club.id },
      create: { clubId: club.id, mimeType, data: file.buffer },
      update: { mimeType, data: file.buffer, updatedAt: new Date() },
    });
    const logoUrl = `${this.publicApiUrl()}/clubs/${club.id}/logo?v=${Date.now()}`;
    const updated = await this.prisma.club.update({ where: { id: club.id }, data: { logoUrl } });
    // nové logo: doplní sa tam, kde chýbalo; pri zámene loga vedením sa prepíše aj v už vytvorených turnajoch a zápasoch
    if (hadLogo) await this.setCopies(updated.name, logoUrl);
    else await this.fillMissingLogos(updated.name, logoUrl);
    return updated;
  }

  /** Nastaví (alebo zruší — null) logo vo všetkých zápasoch a turnajoch s týmto klubom, aj keď tam už nejaké bolo. */
  private async setCopies(clubName: string, logoUrl: string | null) {
    await Promise.all([
      this.prisma.tournamentParticipant.updateMany({ where: { clubName: { equals: clubName, mode: 'insensitive' } }, data: { logoUrl } }),
      this.prisma.match.updateMany({ where: { opponent: { equals: clubName, mode: 'insensitive' } }, data: { opponentLogo: logoUrl } }),
    ]);
  }

  /** Odstránenie loga klubu (aj z už vytvorených zápasov a turnajov) — len vedenie. */
  async removeLogo(id: string) {
    const club = await this.prisma.club.findUnique({ where: { id } });
    if (!club) throw new NotFoundException('Klub neexistuje');
    await this.prisma.clubLogo.deleteMany({ where: { clubId: id } });
    const updated = await this.prisma.club.update({ where: { id }, data: { logoUrl: null } });
    await this.setCopies(club.name, null);
    return updated;
  }

  /**
   * Premenovanie klubu: názov sa zmení v registri aj v už vytvorených zápasoch (súper), turnajoch (účastník)
   * a v názvoch udalostí, ktoré ho obsahujú (napr. „U11 vs Starý názov“). Názov musí byť unikátny.
   */
  async rename(id: string, newName: string) {
    const name = newName?.trim();
    if (!name) throw new BadRequestException('Zadajte názov klubu');
    if (name.length > 120) throw new BadRequestException('Názov klubu je príliš dlhý');
    const club = await this.prisma.club.findUnique({ where: { id } });
    if (!club) throw new NotFoundException('Klub neexistuje');
    if (club.name === name) return club;
    const clash = await this.prisma.club.findFirst({ where: { id: { not: id }, name: { equals: name, mode: 'insensitive' } } });
    if (clash) throw new ConflictException('Klub s týmto názvom už existuje');
    const old = club.name;
    const [updated] = await this.prisma.$transaction([
      this.prisma.club.update({ where: { id }, data: { name } }),
      this.prisma.tournamentParticipant.updateMany({ where: { clubName: { equals: old, mode: 'insensitive' } }, data: { clubName: name } }),
      this.prisma.match.updateMany({ where: { opponent: { equals: old, mode: 'insensitive' } }, data: { opponent: name } }),
    ]);
    await this.prisma.$executeRaw`UPDATE "Event" e SET "title" = replace(e."title", ${old}, ${name}) FROM "Match" m WHERE m."eventId" = e."id" AND m."opponent" = ${name} AND e."title" LIKE '%' || ${old} || '%'`;
    return updated;
  }

  /** Obrázok nahratého loga (na verejné servírovanie). */
  getLogo(clubId: string) {
    return this.prisma.clubLogo.findUnique({ where: { clubId }, select: { mimeType: true, data: true } });
  }

  async remove(id: string) {
    await this.prisma.clubLogo.deleteMany({ where: { clubId: id } });
    await this.prisma.club.delete({ where: { id } });
    return { deleted: true };
  }

  /** Logo klubu podľa mena — na denormalizáciu do zápasu. */
  async logoForName(name?: string | null): Promise<string | null> {
    const trimmed = name?.trim();
    if (!trimmed) return null;
    const club = await this.prisma.club.findFirst({
      where: { name: { equals: trimmed, mode: 'insensitive' } },
    });
    return club?.logoUrl ?? null;
  }

  /** Zabezpečí, že klub s daným menom je v registri (doplní nového súpera). */
  async ensure(name?: string | null) {
    const trimmed = name?.trim();
    if (!trimmed || trimmed === 'Neznámy súper') return;
    const existing = await this.prisma.club.findFirst({
      where: { name: { equals: trimmed, mode: 'insensitive' } },
    });
    if (!existing) await this.prisma.club.create({ data: { name: trimmed } });
  }
}
