import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../notifications/push.service';
import { coachTeamIds, isStaff } from '../auth/scope';
import type { AuthUser } from '../auth/current-user.decorator';

export interface LostItemInput {
  title?: string;
  description?: string | null;
  foundPlace?: string | null;
  storedWith?: string | null;
  photoDataUrl?: string | null;
  teamId?: string | null;
}

const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_PHOTO = 1_500_000;
const PICKED_UP_VISIBLE_DAYS = 14;
const MANAGER_ROLES = ['ADMIN', 'MANAGER', 'COACH', 'GK_COACH'];

const clean = (v: string | null | undefined, max: number, label: string): string | null => {
  const t = (v ?? '').trim();
  if (!t) return null;
  if (t.length > max) throw new BadRequestException(`${label} je príliš dlhé (max ${max} znakov)`);
  return t;
};

/** Straty a nálezy: tréner/vedenie pridá nález (fotka, družstvo), rodičia družstva dostanú upozornenie a môžu sa prihlásiť „Je to naše". */
@Injectable()
export class LostFoundService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {}

  private isManagerRole(user: AuthUser) {
    return user.roles.some((r) => MANAGER_ROLES.includes(r.role));
  }
  /** Spravuje nález: vedenie, jeho autor, alebo tréner družstva nálezu. */
  private canManage(user: AuthUser, item: { createdById: string | null; teamId: string | null }) {
    if (isStaff(user) || item.createdById === user.id) return true;
    return !!item.teamId && coachTeamIds(user).includes(item.teamId);
  }

  /** Družstvá (aktívna sezóna), v ktorých sú deti rodiča / hráč sám. */
  private async myTeamIds(user: AuthUser): Promise<string[]> {
    const season = await this.prisma.season.findFirst({ where: { isActive: true }, select: { id: true } });
    if (!season) return [];
    const rows = await this.prisma.teamMembership.findMany({
      where: {
        seasonId: season.id,
        leftAt: null,
        member: { isDemo: user.isDemo, OR: [{ user: { id: user.id } }, { guardians: { some: { userId: user.id } } }] },
      },
      select: { teamId: true },
    });
    return [...new Set(rows.map((r) => r.teamId))];
  }

  async list(user: AuthUser, now: Date = new Date()) {
    const since = new Date(now.getTime() - PICKED_UP_VISIBLE_DAYS * 86400_000);
    const manager = this.isManagerRole(user);
    const scope = manager ? {} : { OR: [{ teamId: null }, { teamId: { in: await this.myTeamIds(user) } }] };
    const items = await this.prisma.lostItem.findMany({
      where: {
        isDemo: user.isDemo,
        AND: [{ OR: [{ status: { not: 'PICKED_UP' as never } }, { pickedUpAt: { gt: since } }] }, scope],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        team: { select: { id: true, name: true } },
        createdBy: { select: { firstName: true, lastName: true } },
        claims: { select: { userId: true, note: true, createdAt: true, user: { select: { firstName: true, lastName: true } } } },
      },
    });
    return items.map((i) => {
      const manage = this.canManage(user, i);
      return {
        id: i.id,
        title: i.title,
        description: i.description,
        foundPlace: i.foundPlace,
        storedWith: i.storedWith,
        photoDataUrl: i.photoDataUrl,
        status: i.status,
        team: i.team,
        createdAt: i.createdAt,
        pickedUpAt: i.pickedUpAt,
        createdByName: i.createdBy ? `${i.createdBy.firstName} ${i.createdBy.lastName}`.trim() : null,
        claimedByMe: i.claims.some((c) => c.userId === user.id),
        claimsCount: i.claims.length,
        canManage: manage,
        claims: manage ? i.claims.map((c) => ({ name: `${c.user.firstName} ${c.user.lastName}`.trim(), note: c.note, createdAt: c.createdAt })) : [],
      };
    });
  }

  /** Používatelia, ktorí majú dostať upozornenie: rodičia + hráči s kontom v družstve (alebo v celom klube). */
  private async recipients(teamId: string | null, isDemo: boolean): Promise<string[]> {
    const season = await this.prisma.season.findFirst({ where: { isActive: true }, select: { id: true } });
    if (!season) return [];
    const members = await this.prisma.member.findMany({
      where: {
        isDemo,
        status: 'ACTIVE' as never,
        memberships: { some: { seasonId: season.id, leftAt: null, ...(teamId ? { teamId } : {}), team: { isGoalkeeperGroup: false } } },
      },
      select: { userId: true, guardians: { select: { userId: true } } },
    });
    const ids = new Set<string>();
    for (const m of members) {
      if (m.userId) ids.add(m.userId);
      m.guardians.forEach((g) => ids.add(g.userId));
    }
    return [...ids];
  }

  async create(input: LostItemInput, user: AuthUser) {
    if (!this.isManagerRole(user)) throw new ForbiddenException('Nález môže pridať len tréner alebo vedenie');
    const title = clean(input.title, 120, 'Názov');
    if (!title || title.length < 2) throw new BadRequestException('Zadajte, čo sa našlo');
    const description = clean(input.description, 1000, 'Popis');
    const foundPlace = clean(input.foundPlace, 200, 'Miesto a čas nálezu');
    const storedWith = clean(input.storedWith, 200, 'Miesto uloženia');
    let photo: string | null = null;
    if (input.photoDataUrl) {
      if (input.photoDataUrl.length > MAX_PHOTO || !PHOTO_RE.test(input.photoDataUrl)) {
        throw new BadRequestException('Fotka musí byť obrázok (JPEG/PNG/WebP) do 1,5 MB');
      }
      photo = input.photoDataUrl;
    }
    let teamId: string | null = input.teamId || null;
    if (teamId) {
      const team = await this.prisma.team.findUnique({ where: { id: teamId }, select: { id: true, isDemo: true } });
      if (!team || team.isDemo !== user.isDemo) throw new BadRequestException('Družstvo neexistuje');
    }
    if (!isStaff(user)) {
      // tréner pridáva len za svoje družstvo (bez „celý klub")
      if (!teamId || !coachTeamIds(user).includes(teamId)) {
        throw new ForbiddenException('Tréner môže pridať nález len pre svoje družstvo');
      }
    }
    teamId = teamId ?? null;

    const item = await this.prisma.lostItem.create({
      data: { title, description, foundPlace, storedWith, photoDataUrl: photo, teamId, isDemo: user.isDemo, createdById: user.id },
      include: { team: { select: { name: true } } },
    });
    const to = (await this.recipients(teamId, user.isDemo)).filter((u) => u !== user.id);
    await this.push.notifyUsers(to, {
      title: `Straty a nálezy${item.team ? ` · ${item.team.name}` : ''}`,
      body: `Našla sa vec: ${item.title}. Pozrite si ju v portáli alebo aplikácii — možno patrí vášmu dieťaťu.`,
      data: { type: 'lost-found', id: item.id },
    });
    return { id: item.id, notified: to.length };
  }

  private async load(id: string, user: AuthUser) {
    const item = await this.prisma.lostItem.findUnique({ where: { id } });
    if (!item || item.isDemo !== user.isDemo) throw new NotFoundException('Nález neexistuje');
    return item;
  }

  async claim(id: string, note: string | null | undefined, user: AuthUser) {
    const item = await this.load(id, user);
    if (item.status === 'PICKED_UP') throw new BadRequestException('Táto vec už bola vyzdvihnutá');
    if (item.teamId && !(await this.myTeamIds(user)).includes(item.teamId) && !this.isManagerRole(user)) {
      throw new ForbiddenException('Tento nález nie je pre vaše družstvo');
    }
    const text = clean(note, 300, 'Poznámka');
    await this.prisma.lostItemClaim.upsert({
      where: { itemId_userId: { itemId: id, userId: user.id } },
      create: { itemId: id, userId: user.id, note: text },
      update: { note: text },
    });
    await this.prisma.lostItem.update({ where: { id }, data: { status: 'CLAIMED' } });
    const who = await this.prisma.user.findUnique({ where: { id: user.id }, select: { firstName: true, lastName: true } });
    if (item.createdById && item.createdById !== user.id) {
      await this.push.notifyUsers([item.createdById], {
        title: 'Straty a nálezy: niekto sa prihlásil',
        body: `${who ? `${who.firstName} ${who.lastName}`.trim() : 'Rodič'} hlási, že „${item.title}“ patrí jeho dieťaťu.`,
        data: { type: 'lost-found', id },
      });
    }
    return { ok: true };
  }

  async pickUp(id: string, user: AuthUser, now: Date = new Date()) {
    const item = await this.load(id, user);
    if (!this.canManage(user, item)) throw new ForbiddenException('Nález môže vybaviť len tréner družstva alebo vedenie');
    await this.prisma.lostItem.update({ where: { id }, data: { status: 'PICKED_UP' as never, pickedUpAt: now } });
    return { ok: true };
  }

  async remove(id: string, user: AuthUser) {
    const item = await this.load(id, user);
    if (!this.canManage(user, item)) throw new ForbiddenException('Nález môže zmazať len tréner družstva alebo vedenie');
    await this.prisma.lostItem.delete({ where: { id } });
    return { ok: true };
  }
}
