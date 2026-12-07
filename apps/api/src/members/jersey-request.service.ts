import { Injectable, Logger } from '@nestjs/common';
import type { JerseyRequestInput, MemberStatus } from '@fkknv/shared';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../notifications/push.service';
import { EmailService } from '../notifications/email.service';
import type { AuthUser } from '../auth/current-user.decorator';
import { coachTeamIds, isStaff } from '../auth/scope';

const RECENT_MS = 3 * 24 * 3600 * 1000;
const PORTAL_URL = 'https://fkknv.sk/portal/cislo-dresu';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Rozosielanie žiadosti rodičom (push + e-mail), aby zadali číslo dresu dieťaťa v portáli. */
@Injectable()
export class JerseyRequestService {
  private readonly logger = new Logger(JerseyRequestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly email: EmailService,
  ) {}

  async send(input: JerseyRequestInput, user: AuthUser, now: Date = new Date()) {
    const staff = isStaff(user);
    const own = coachTeamIds(user);
    const season = await this.prisma.season.findFirst({ where: { isActive: true }, select: { id: true } });
    if (!season) return { members: 0, pushUsers: 0, emailsSent: 0, skippedRecent: 0, noRecipient: 0, sent: false };

    // tréner smie žiadať len za hráčov svojich družstiev
    const teamScope: string[] | null = staff ? null : own;
    const teamFilter: Record<string, unknown> = { seasonId: season.id, leftAt: null, team: { isGoalkeeperGroup: false } };
    if (input.scope === 'team') {
      if (teamScope && !teamScope.includes(input.teamId!)) return { members: 0, pushUsers: 0, emailsSent: 0, skippedRecent: 0, noRecipient: 0, sent: false };
      teamFilter.teamId = input.teamId;
    } else if (teamScope) {
      teamFilter.teamId = { in: teamScope };
    }

    const members = await this.prisma.member.findMany({
      where: {
        isDemo: user.isDemo,
        status: 'ACTIVE' as MemberStatus,
        memberships: { some: teamFilter },
        ...(input.scope === 'members' ? { id: { in: input.memberIds ?? [] } } : {}),
        ...(input.includeWithNumber || input.scope === 'members' ? {} : { jerseyNumber: null }),
      },
      select: {
        id: true,
        firstName: true,
        jerseyRequestedAt: true,
        userId: true,
        guardians: { select: { userId: true, user: { select: { email: true } } } },
      },
    });

    let skippedRecent = 0;
    let noRecipient = 0;
    const targets: typeof members = [];
    for (const m of members) {
      if (!input.force && m.jerseyRequestedAt && now.getTime() - m.jerseyRequestedAt.getTime() < RECENT_MS) {
        skippedRecent++;
        continue;
      }
      if (m.guardians.length === 0 && !m.userId) {
        noRecipient++;
        continue;
      }
      targets.push(m);
    }

    if (input.dryRun) return { members: targets.length, pushUsers: 0, emailsSent: 0, skippedRecent, noRecipient, sent: false };

    let emailsSent = 0;
    const pushIds = new Set<string>();
    for (const m of targets) {
      const userIds = [...new Set([...m.guardians.map((g) => g.userId), ...(m.userId ? [m.userId] : [])])];
      userIds.forEach((u) => pushIds.add(u));
      await this.push.notifyUsers(userIds, {
        title: 'Číslo dresu vášho dieťaťa',
        body: `Napíšte nám, prosím, aké číslo dresu má ${m.firstName}. Zadáte ho v portáli: Klub → Číslo dresu.`,
        data: { type: 'info' },
      });
      const emails = [...new Set(m.guardians.map((g) => g.user.email?.trim().toLowerCase()).filter((e): e is string => !!e))];
      if (emails.length) {
        const r = await this.email.send(
          emails,
          `Číslo dresu: ${m.firstName}`,
          `<p>Dobrý deň,</p>
           <p>prosíme vás, napíšte nám, aké <strong>číslo dresu</strong> má <strong>${esc(m.firstName)}</strong>.
           Číslo zadáte v klubovom portáli v sekcii <strong>Klub → Číslo dresu</strong>:</p>
           <p><a href="${PORTAL_URL}">${PORTAL_URL}</a></p>
           <p>Pri zadaní číslo preveríme, aby sa v družstve neopakovalo. Po vašom potvrdení ho zapíšeme k hráčovi a zobrazí sa na jeho karte na webe klubu.</p>
           <p>Ďakujeme.<br/>FK Košická Nová Ves</p>`,
        );
        if (r.sent) emailsSent += emails.length;
        else this.logger.warn(`Žiadosť o číslo dresu: e-mail zlyhal (${r.reason ?? 'neznáma chyba'})`);
      }
    }
    if (targets.length) {
      await this.prisma.member.updateMany({ where: { id: { in: targets.map((t) => t.id) } }, data: { jerseyRequestedAt: now } });
    }
    return { members: targets.length, pushUsers: pushIds.size, emailsSent, skippedRecent, noRecipient, sent: true };
  }
}
