import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../notifications/push.service';
import { EmailService } from '../notifications/email.service';
import {
  ageOn,
  buildEmailHtml,
  buildPush,
  buildSubject,
  categoriesFor,
  isBirthdayToday,
  mdOf,
  namedayFor,
  type GreetingContext,
} from './greetings.logic';

export interface PlannedGreeting {
  memberId: string;
  memberName: string;
  kind: 'BIRTHDAY' | 'NAMEDAY';
  context: GreetingContext;
  recipients: Array<{ userId: string; email: string }>;
}

/** Dnešný dátum v Bratislave ako UTC polnoc (porovnáva sa s dátumami narodenia uloženými ako UTC). */
export function bratislavaToday(now = new Date()): Date {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bratislava', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return new Date(`${p}T00:00:00Z`);
}

/** Gratulácie hráčom k narodeninám a meninám (deti → rodičom, dospelí → sebe). */
@Injectable()
export class GreetingsService {
  private readonly logger = new Logger(GreetingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly email: EmailService,
  ) {}

  @Cron('0 8 * * *', { timeZone: 'Europe/Bratislava' })
  async daily() {
    try {
      const res = await this.run(bratislavaToday());
      this.logger.log(`Gratulácie: odoslaných ${res.sent}, preskočených ${res.skipped}`);
    } catch (e) {
      this.logger.warn(`Gratulácie zlyhali: ${e instanceof Error ? e.message : e}`);
    }
  }

  /** Zostaví zoznam gratulácií na daný deň (nič neodosiela). */
  async plan(today: Date): Promise<PlannedGreeting[]> {
    const members = await this.prisma.member.findMany({
      where: { status: 'ACTIVE', isDemo: false, birthDate: { not: null } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        sex: true,
        birthDate: true,
        user: { select: { id: true, email: true, isDemo: true } },
        guardians: { select: { user: { select: { id: true, email: true, isDemo: true } } } },
      },
    });
    const md = mdOf(today);
    const out: PlannedGreeting[] = [];
    for (const m of members) {
      if (!m.birthDate) continue;
      let kind: 'BIRTHDAY' | 'NAMEDAY' | null = null;
      if (isBirthdayToday(m.birthDate, today)) kind = 'BIRTHDAY';
      else if (namedayFor(m.firstName)?.dates.includes(md)) kind = 'NAMEDAY';
      if (!kind) continue;
      const age = ageOn(m.birthDate, today);
      const guardians = m.guardians.map((g) => g.user).filter((u) => !u.isDemo);
      const own = m.user && !m.user.isDemo ? [m.user] : [];
      const toParent = age < 18 && guardians.length > 0;
      const users = toParent ? guardians : own;
      const seen = new Set<string>();
      const recipients = users.filter((u) => (seen.has(u.id) ? false : (seen.add(u.id), true))).map((u) => ({ userId: u.id, email: u.email }));
      out.push({
        memberId: m.id,
        memberName: `${m.firstName} ${m.lastName}`,
        kind,
        recipients,
        context: {
          kind,
          firstName: m.firstName.trim().split(/\s+/)[0] ?? m.firstName,
          toParent,
          sex: m.sex,
          age,
          categories: categoriesFor(m.birthDate, today),
        },
      });
    }
    return out;
  }

  /** Odošle dnešné gratulácie; každú gratuláciu (hráč + druh + rok) najviac raz. */
  async run(today: Date): Promise<{ sent: number; skipped: number }> {
    const planned = await this.plan(today);
    const year = today.getUTCFullYear();
    let sent = 0;
    let skipped = 0;
    for (const g of planned) {
      if (g.recipients.length === 0) {
        skipped++;
        continue;
      }
      try {
        await this.prisma.greetingLog.create({ data: { memberId: g.memberId, kind: g.kind, year } });
      } catch {
        skipped++; // už odoslané (unikátny kľúč) alebo chyba zápisu
        continue;
      }
      const msg = buildPush(g.context);
      await this.push.notifyUsers(g.recipients.map((r) => r.userId), { ...msg, data: { type: 'greeting' } }).catch(() => undefined);
      const html = buildEmailHtml(g.context);
      const subject = buildSubject(g.context);
      for (const r of g.recipients) await this.email.send([r.email], subject, html).catch(() => undefined);
      sent++;
    }
    return { sent, skipped };
  }

  /** Neodoslané gratulácie na najbližších `days` dní (pre kontrolu pred spustením) a mená bez nájdených meníň. */
  async preview(from: Date, days: number) {
    const upcoming: Array<{ date: string; kind: string; member: string; recipients: number }> = [];
    for (let i = 0; i < days; i++) {
      const day = new Date(from.getTime() + i * 86_400_000);
      for (const g of await this.plan(day)) upcoming.push({ date: day.toISOString().slice(0, 10), kind: g.kind, member: g.memberName, recipients: g.recipients.length });
    }
    const members = await this.prisma.member.findMany({
      where: { status: 'ACTIVE', isDemo: false, birthDate: { not: null } },
      select: { firstName: true },
    });
    const unmatched = [...new Set(members.filter((m) => !namedayFor(m.firstName)).map((m) => m.firstName))].sort();
    return { upcoming, unmatched };
  }
}
