import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../notifications/push.service';
import { EmailService } from '../notifications/email.service';
import { buildNotice } from './event-notify-format';

export interface NotifyEvent {
  id: string;
  type: string;
  teamId: string | null;
  title: string;
  startAt: Date;
  endAt: Date | null;
  location: string | null;
}

export interface Audience {
  userIds: string[];
  emails: string[];
}

/**
 * Upozornenia na zrušenie alebo zmenu udalosti: push (vyskakovacia notifikácia v aplikácii)
 * + e-mail hráčom, rodičom a trénerom. Chyba pri odosielaní nikdy nezhodí hlavnú operáciu.
 */
@Injectable()
export class EventNotifyService {
  private readonly logger = new Logger(EventNotifyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly email: EmailService,
  ) {}

  /**
   * Komu udalosť patrí: tréning → hráči družstva, rodičia, tréneri; zápas/turnaj → nominovaní hráči,
   * rodičia a tréneri; rodičovské združenie → družstvá z cieľa (prázdny cieľ = celý klub);
   * celoklubové podujatie → všetci aktívni členovia. Pri zrušení sa musí zistiť PRED zmazaním udalosti.
   */
  async audience(event: Pick<NotifyEvent, 'id' | 'type' | 'teamId'>): Promise<Audience> {
    const person = { select: { id: true, email: true } } as const;
    const memberSelect = { user: person, guardians: { select: { user: person } } } as const;
    const isMatch = event.type === 'MATCH' || event.type === 'TOURNAMENT';
    const activeSeason = { season: { isActive: true }, leftAt: null } as const;

    let members: Array<{ user: { id: string; email: string | null } | null; guardians: Array<{ user: { id: string; email: string | null } }> }> = [];
    let coachWhere: Record<string, unknown> = { role: 'COACH' };

    if (event.type === 'PARENT_MEETING') {
      const aud = await this.prisma.team.findMany({ where: { audienceEvents: { some: { id: event.id } } }, select: { id: true } });
      const ids = aud.map((t) => t.id);
      if (event.teamId && !ids.includes(event.teamId)) ids.push(event.teamId);
      members = await this.prisma.member.findMany({
        where: { memberships: { some: { ...(ids.length ? { teamId: { in: ids } } : {}), ...activeSeason } } },
        select: memberSelect,
      });
      if (ids.length) coachWhere = { role: 'COACH', teamId: { in: ids } };
    } else if (event.type === 'CLUB_EVENT') {
      members = await this.prisma.member.findMany({ where: { memberships: { some: activeSeason } }, select: memberSelect });
    } else if (isMatch) {
      const match = await this.prisma.match.findUnique({
        where: { eventId: event.id },
        select: { nominations: { where: { status: { not: 'REMOVED' } }, select: { member: { select: memberSelect } } } },
      });
      members = (match?.nominations ?? []).map((n) => n.member);
      if (event.teamId) coachWhere = { role: 'COACH', teamId: event.teamId };
    } else if (event.teamId) {
      members = await this.prisma.member.findMany({
        where: { memberships: { some: { teamId: event.teamId, ...activeSeason } } },
        select: memberSelect,
      });
      coachWhere = { role: 'COACH', teamId: event.teamId };
    } else {
      return { userIds: [], emails: [] };
    }

    const coaches = await this.prisma.userRole.findMany({
      where: coachWhere as never,
      select: { userId: true, user: { select: { email: true } } },
    });

    const userIds = new Set<string>();
    const emails = new Set<string>();
    const add = (p?: { id: string; email: string | null } | null) => {
      if (!p) return;
      userIds.add(p.id);
      if (p.email) emails.add(p.email.trim().toLowerCase());
    };
    for (const m of members) {
      add(m.user);
      for (const g of m.guardians) add(g.user);
    }
    for (const c of coaches) {
      userIds.add(c.userId);
      if (c.user.email) emails.add(c.user.email.trim().toLowerCase());
    }
    return { userIds: [...userIds], emails: [...emails] };
  }

  /** Zmena údajov udalosti (termín, miesto, názov, súper…). `changes` = opis zmien po slovensky. */
  async changed(event: NotifyEvent, changes: string[], opts: { actorId?: string } = {}): Promise<void> {
    if (changes.length === 0 || event.startAt.getTime() < Date.now()) return;
    const audience = await this.audience(event);
    await this.send('CHANGED', event, audience, changes, [], opts.actorId);
  }

  /** Zrušenie udalosti (alebo viacerých termínov série). `audience` sa zisťuje pred zmazaním. */
  async cancelled(event: NotifyEvent, audience: Audience, opts: { actorId?: string; series?: Date[] } = {}): Promise<void> {
    const upcoming = (opts.series ?? []).filter((d) => d.getTime() >= Date.now());
    if (!opts.series && event.startAt.getTime() < Date.now()) return;
    if (opts.series && upcoming.length === 0) return;
    await this.send('CANCELLED', event, audience, [], upcoming, opts.actorId);
  }

  private async send(
    kind: 'CANCELLED' | 'CHANGED',
    event: NotifyEvent,
    audience: Audience,
    changes: string[],
    series: Date[],
    actorId?: string,
  ): Promise<void> {
    let { userIds, emails } = audience;
    if (actorId) {
      userIds = userIds.filter((id) => id !== actorId);
      const actor = await this.prisma.user.findUnique({ where: { id: actorId }, select: { email: true } });
      const actorEmail = actor?.email?.trim().toLowerCase();
      if (actorEmail) emails = emails.filter((e) => e !== actorEmail);
    }
    const notice = buildNotice(kind, event, changes, series);
    await this.push
      .notifyUsers(userIds, {
        title: notice.pushTitle,
        body: notice.pushBody,
        data: { type: kind === 'CANCELLED' ? 'event-cancelled' : 'event-changed', eventId: event.id },
      })
      .catch((e) => this.logger.warn(`Push k udalosti zlyhal: ${e instanceof Error ? e.message : e}`));
    // e-mail každému zvlášť (adresy príjemcov sa navzájom nezobrazia)
    for (const to of emails) {
      await this.email.send([to], notice.subject, notice.html).catch(() => undefined);
    }
  }
}
