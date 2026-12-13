import { Logger, BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Cron } from '@nestjs/schedule';
import { PushService } from '../notifications/push.service';
import { EmailService } from '../notifications/email.service';
import { coachTeamIds, isStaff } from '../auth/scope';
import type { AuthUser } from '../auth/current-user.decorator';

export interface PollInput {
  question?: string;
  description?: string | null;
  options?: string[];
  /** prázdne / chýba = celý klub (len vedenie) */
  teamIds?: string[];
  closesAt?: string;
}

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 8;

const clean = (v: string | null | undefined, max: number, label: string): string | null => {
  const t = (v ?? '').trim();
  if (!t) return null;
  if (t.length > max) throw new BadRequestException(`${label} je príliš dlhé (max ${max} znakov)`);
  return t;
};

/** Ankety pre družstvá / celý klub. Hlasujú hráči aj rodičia, 1 hlas na účet (zmena hlasu do uzávierky). */
@Injectable()
export class PollsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly email: EmailService,
  ) {}

  private readonly logger = new Logger(PollsService.name);

  private isManagerRole(user: AuthUser) {
    return user.roles.some((r) => ['ADMIN', 'MANAGER', 'COACH'].includes(r.role));
  }

  private isOpen(p: { closesAt: Date; closedAt: Date | null }, now: Date) {
    return !p.closedAt && p.closesAt > now;
  }

  private async activeSeasonId(): Promise<string | null> {
    return (await this.prisma.season.findFirst({ where: { isActive: true }, select: { id: true } }))?.id ?? null;
  }

  /** Družstvá, v ktorých je hráč (vlastný účet) alebo jeho dieťa. */
  private async myTeamIds(user: AuthUser): Promise<string[]> {
    const seasonId = await this.activeSeasonId();
    if (!seasonId) return [];
    const rows = await this.prisma.teamMembership.findMany({
      where: {
        seasonId,
        leftAt: null,
        member: { isDemo: user.isDemo, OR: [{ user: { id: user.id } }, { guardians: { some: { userId: user.id } } }] },
      },
      select: { teamId: true },
    });
    return [...new Set(rows.map((r) => r.teamId))];
  }

  /** Účty (hráči s kontom + rodičia), ktoré môžu v ankete hlasovať. */
  private async eligibleUserIds(teamIds: string[], isDemo: boolean): Promise<string[]> {
    const seasonId = await this.activeSeasonId();
    if (!seasonId) return [];
    const members = await this.prisma.member.findMany({
      where: {
        isDemo,
        status: 'ACTIVE' as never,
        memberships: { some: { seasonId, leftAt: null, ...(teamIds.length ? { teamId: { in: teamIds } } : {}) } },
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

  private canManage(user: AuthUser, poll: { authorId: string; teams: Array<{ teamId: string }> }) {
    if (isStaff(user) || poll.authorId === user.id) return true;
    const own = coachTeamIds(user);
    return poll.teams.length > 0 && poll.teams.every((t) => own.includes(t.teamId));
  }

  async list(user: AuthUser, now: Date = new Date()) {
    const mine = await this.myTeamIds(user);
    const coach = coachTeamIds(user);
    const polls = await this.prisma.poll.findMany({
      where: {
        isDemo: user.isDemo,
        ...(isStaff(user)
          ? {}
          : {
              OR: [
                { authorId: user.id },
                { teams: { none: {} } },
                { teams: { some: { teamId: { in: [...mine, ...coach] } } } },
              ],
            }),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        author: { select: { firstName: true, lastName: true } },
        options: { orderBy: { sortOrder: 'asc' }, include: { _count: { select: { votes: true } } } },
        teams: { include: { team: { select: { name: true } } } },
        votes: { where: { userId: user.id }, select: { optionId: true } },
      },
    });
    const out = [];
    for (const p of polls) {
      // „Celý klub" vidí len hlasujúci, ktorý je v klube; vedenie a autor vždy
      const manage = this.canManage(user, p);
      const open = this.isOpen(p, now);
      const total = p.options.reduce((n, o) => n + o._count.votes, 0);
      const mineVote = p.votes[0]?.optionId ?? null;
      const eligible = p.teams.length === 0 ? mine.length > 0 : p.teams.some((t) => mine.includes(t.teamId));
      let voted: number | null = null;
      let expected: number | null = null;
      let nonVoters: string[] = [];
      if (manage) {
        const ids = await this.eligibleUserIds(
          p.teams.map((t) => t.teamId),
          p.isDemo,
        );
        expected = ids.length;
        const voterRows = await this.prisma.pollVote.findMany({ where: { pollId: p.id }, select: { userId: true } });
        const voterSet = new Set(voterRows.map((v) => v.userId));
        voted = voterSet.size;
        const missing = ids.filter((u) => !voterSet.has(u));
        if (missing.length) {
          const users = await this.prisma.user.findMany({ where: { id: { in: missing } }, select: { firstName: true, lastName: true } });
          nonVoters = users.map((u) => `${u.firstName} ${u.lastName}`.trim()).sort((a, b) => a.localeCompare(b, 'sk'));
        }
      }
      out.push({
        id: p.id,
        question: p.question,
        description: p.description,
        authorName: `${p.author.firstName} ${p.author.lastName}`.trim(),
        teams: p.teams.map((t) => ({ id: t.teamId, name: t.team.name })),
        closesAt: p.closesAt,
        createdAt: p.createdAt,
        open,
        total,
        myOptionId: mineVote,
        canVote: open && eligible,
        canManage: manage,
        voted,
        expected,
        nonVoters,
        options: p.options.map((o) => ({ id: o.id, label: o.label, votes: o._count.votes })),
      });
    }
    return out;
  }

  async create(input: PollInput, user: AuthUser, now: Date = new Date()) {
    if (!this.isManagerRole(user)) throw new ForbiddenException('Anketu môže vytvoriť tréner alebo vedenie');
    const question = clean(input.question, 200, 'Otázka');
    if (!question || question.length < 3) throw new BadRequestException('Zadajte otázku ankety');
    const description = clean(input.description, 1000, 'Popis');
    const options = (input.options ?? []).map((o) => (o ?? '').trim()).filter(Boolean);
    if (options.length < MIN_OPTIONS) throw new BadRequestException('Anketa potrebuje aspoň 2 možnosti');
    if (options.length > MAX_OPTIONS) throw new BadRequestException(`Anketa môže mať najviac ${MAX_OPTIONS} možností`);
    if (options.some((o) => o.length > 100)) throw new BadRequestException('Možnosť je príliš dlhá (max 100 znakov)');
    if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) throw new BadRequestException('Možnosti sa nesmú opakovať');
    const closesAt = new Date(input.closesAt ?? '');
    if (Number.isNaN(closesAt.getTime()) || closesAt <= now) throw new BadRequestException('Uzávierka musí byť v budúcnosti');

    const teamIds = [...new Set(input.teamIds ?? [])];
    if (teamIds.length) {
      const teams = await this.prisma.team.findMany({ where: { id: { in: teamIds } }, select: { id: true, isDemo: true } });
      if (teams.length !== teamIds.length || teams.some((t) => t.isDemo !== user.isDemo)) throw new BadRequestException('Družstvo neexistuje');
    }
    if (!isStaff(user)) {
      const own = coachTeamIds(user);
      if (!teamIds.length) throw new ForbiddenException('Tréner môže anketu zadať len pre svoje družstvá');
      if (teamIds.some((t) => !own.includes(t))) throw new ForbiddenException('Tréner môže anketu zadať len pre svoje družstvá');
    }

    const poll = await this.prisma.poll.create({
      data: {
        question,
        description,
        authorId: user.id,
        isDemo: user.isDemo,
        closesAt,
        options: { create: options.map((label, i) => ({ label, sortOrder: i })) },
        teams: { create: teamIds.map((teamId) => ({ teamId })) },
      },
    });
    const to = (await this.eligibleUserIds(teamIds, user.isDemo)).filter((u) => u !== user.id);
    await this.push.notifyUsers(to, {
      title: 'Nová anketa',
      body: question,
      data: { type: 'poll', id: poll.id },
    });
    return { id: poll.id, notified: to.length };
  }

  private async load(id: string, user: AuthUser) {
    const p = await this.prisma.poll.findUnique({ where: { id }, include: { teams: true } });
    if (!p || p.isDemo !== user.isDemo) throw new NotFoundException('Anketa neexistuje');
    return p;
  }

  async vote(id: string, optionId: string | undefined, user: AuthUser, now: Date = new Date()) {
    const p = await this.load(id, user);
    if (!this.isOpen(p, now)) throw new BadRequestException('Anketa je už uzavretá');
    if (p.teams.length) {
      const mine = await this.myTeamIds(user);
      if (!p.teams.some((t) => mine.includes(t.teamId))) throw new ForbiddenException('Táto anketa nie je pre vaše družstvo');
    } else if (!(await this.myTeamIds(user)).length) {
      throw new ForbiddenException('Táto anketa nie je pre vás');
    }
    const option = optionId ? await this.prisma.pollOption.findFirst({ where: { id: optionId, pollId: id } }) : null;
    if (!option) throw new BadRequestException('Vyberte možnosť');
    await this.prisma.pollVote.upsert({
      where: { pollId_userId: { pollId: id, userId: user.id } },
      create: { pollId: id, optionId: option.id, userId: user.id },
      update: { optionId: option.id },
    });
    return { ok: true };
  }

  async close(id: string, user: AuthUser, now: Date = new Date()) {
    const p = await this.load(id, user);
    if (!this.canManage(user, p)) throw new ForbiddenException('Anketu môže uzavrieť len jej autor alebo vedenie');
    await this.prisma.poll.update({ where: { id }, data: { closedAt: now } });
    await this.finalize(id, now);
    return { ok: true };
  }

  async remind(id: string, user: AuthUser, now: Date = new Date()) {
    const p = await this.load(id, user);
    if (!this.canManage(user, p)) throw new ForbiddenException('Pripomenúť môže len autor alebo vedenie');
    if (!this.isOpen(p, now)) throw new BadRequestException('Anketa je už uzavretá');
    const ids = await this.eligibleUserIds(
      p.teams.map((t) => t.teamId),
      p.isDemo,
    );
    const voters = new Set((await this.prisma.pollVote.findMany({ where: { pollId: id }, select: { userId: true } })).map((v) => v.userId));
    const to = ids.filter((u) => !voters.has(u));
    await this.push.notifyUsers(to, { title: 'Pripomienka ankety', body: p.question, data: { type: 'poll', id } });
    return { notified: to.length };
  }

  async remove(id: string, user: AuthUser) {
    const p = await this.load(id, user);
    if (!this.canManage(user, p)) throw new ForbiddenException('Anketu môže zmazať len jej autor alebo vedenie');
    await this.prisma.poll.delete({ where: { id } });
    return { ok: true };
  }

  /** Každú minútu: ankety po uzávierke (alebo skoro uzavreté), ktorým ešte nebol rozposlaný výsledok. */
  @Cron('* * * * *')
  async sweep(now: Date = new Date()) {
    const due = await this.prisma.poll.findMany({
      where: { resultSentAt: null, OR: [{ closedAt: { not: null } }, { closesAt: { lte: now } }] },
      select: { id: true },
      take: 20,
    });
    for (const p of due) {
      try {
        await this.finalize(p.id, now);
      } catch (e) {
        this.logger.warn(`Výsledok ankety ${p.id} sa nepodarilo rozposlať: ${e instanceof Error ? e.message : e}`);
      }
    }
  }

  /** Rozpošle výsledok ankety (push aj e-mail) hlasujúcim a autorovi. Spraví sa najviac raz. */
  async finalize(id: string, now: Date = new Date()) {
    // atomicky „zaber" odoslanie, aby ho nespravili dva behy naraz
    const claimed = await this.prisma.poll.updateMany({ where: { id, resultSentAt: null }, data: { resultSentAt: now } });
    if (claimed.count === 0) return { notified: 0 };
    const p = await this.prisma.poll.findUnique({
      where: { id },
      include: {
        teams: { include: { team: { select: { name: true } } } },
        options: { orderBy: { sortOrder: 'asc' }, include: { _count: { select: { votes: true } } } },
      },
    });
    if (!p) return { notified: 0 };
    const total = p.options.reduce((n, o) => n + o._count.votes, 0);
    const max = Math.max(0, ...p.options.map((o) => o._count.votes));
    const winners = max > 0 ? p.options.filter((o) => o._count.votes === max).map((o) => o.label) : [];
    const summary = total === 0 ? 'Nikto nehlasoval.' : `${winners.length > 1 ? 'Remíza: ' : 'Vyhralo: '}${winners.join(', ')} (${max} z ${total} hlasov)`;

    const ids = new Set(await this.eligibleUserIds(p.teams.map((t) => t.teamId), p.isDemo));
    ids.add(p.authorId);
    const users = await this.prisma.user.findMany({ where: { id: { in: [...ids] } }, select: { id: true, email: true } });

    await this.push.notifyUsers([...ids], { title: `Výsledok ankety: ${p.question}`, body: summary, data: { type: 'poll', id } });

    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rows = p.options
      .map((o) => {
        const pct = total ? Math.round((o._count.votes / total) * 100) : 0;
        return `<tr><td style="padding:4px 12px 4px 0">${esc(o.label)}</td><td style="padding:4px 0"><b>${o._count.votes}</b> (${pct} %)</td></tr>`;
      })
      .join('');
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#0d1718">
<h2 style="margin:0 0 8px">Výsledok ankety</h2>
<p style="margin:0 0 4px"><b>${esc(p.question)}</b></p>
<p style="margin:0 0 12px;color:#555">${p.teams.length ? esc(p.teams.map((t) => t.team.name).join(', ')) : 'Celý klub'}</p>
<p style="margin:0 0 12px"><b>${esc(summary)}</b></p>
<table style="border-collapse:collapse">${rows}</table>
<p style="margin:16px 0 0;color:#888;font-size:12px">FK Košická Nová Ves · portál fkknv.sk</p></div>`;
    await this.email.send(users.map((u) => u.email), `Výsledok ankety: ${p.question}`, html);
    return { notified: users.length };
  }
}
