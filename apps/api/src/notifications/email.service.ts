import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from './push.service';

/** Limity schránky (Websupport) — počítajú sa príjemcovia, nie správy. */
const HOURLY_LIMIT = Number(process.env.EMAIL_LIMIT_HOUR ?? 250);
const DAILY_LIMIT = Number(process.env.EMAIL_LIMIT_DAY ?? 2000);
/** Odstupy medzi opakovanými pokusmi (min) — spolu 6 pokusov počas ~2 hodín. */
const RETRY_DELAYS_MIN = [1, 5, 15, 30, 60];
const MAX_ATTEMPTS = RETRY_DELAYS_MIN.length + 1;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/**
 * Odosielanie e-mailov cez SMTP Websupportu (noreply@fkknv.sk).
 *
 * `send()` e-mail iba zaradí do fronty (tabuľka EmailQueue) a hneď vráti
 * `sent: true`. Fronta sa spracúva každých 15 s a v kĺzavom okne neodošle
 * viac ako 250 príjemcov za hodinu a 2000 za 24 hodín — zvyšok počká.
 * Pri chybe sa odoslanie opakuje (1, 5, 15, 30, 60 min); ak neprejde ani
 * posledný pokus, dostanú používatelia s rolou ADMIN upozornenie (push + e-mail).
 * Bez SMTP_PASSWORD (dev/test) sa e-mail iba zaloguje.
 */
@Injectable()
export class EmailService implements OnModuleDestroy {
  private readonly logger = new Logger(EmailService.name);
  private readonly from = process.env.EMAIL_FROM ?? 'FK Košická Nová Ves <noreply@fkknv.sk>';
  private readonly user = process.env.SMTP_USER ?? 'noreply@fkknv.sk';
  private readonly password = process.env.SMTP_PASSWORD;
  private transporter?: Transporter;
  private processing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
  ) {}

  private getTransporter(): Transporter {
    if (!this.transporter) {
      const port = Number(process.env.SMTP_PORT ?? 465);
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST ?? 'smtp.m1.websupport.sk',
        port,
        secure: port === 465,
        auth: { user: this.user, pass: this.password },
        pool: true,
        maxConnections: 1,
      });
    }
    return this.transporter;
  }

  onModuleDestroy() {
    this.transporter?.close();
  }

  async send(to: string[], subject: string, html: string, replyTo?: string): Promise<{ sent: boolean; reason?: string }> {
    const recipients = [...new Set(to.map((e) => e.trim()).filter(Boolean))];
    if (recipients.length === 0) return { sent: false, reason: 'Rodičia nemajú v účte vyplnený e-mail.' };
    if (!this.password) {
      this.logger.log(`[DEV e-mail] to=${recipients.join(',')} subject="${subject}"`);
      return { sent: false, reason: 'E-mail nie je nastavený: chýba SMTP_PASSWORD v infra/.env na serveri.' };
    }
    try {
      // veľké rozosielky po 50 príjemcov, aby sa správa vždy zmestila do hodinového limitu
      const chunks: string[][] = [];
      for (let i = 0; i < recipients.length; i += 50) chunks.push(recipients.slice(i, i + 50));
      await this.prisma.emailQueue.createMany({
        data: chunks.map((c) => ({ to: c, subject, html, replyTo: replyTo ?? null, recipients: c.length })),
      });
      void this.processQueue();
      return { sent: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Zaradenie e-mailu do fronty zlyhalo: ${msg}`);
      return { sent: false, reason: `E-mail zlyhal: ${msg}` };
    }
  }

  @Interval(15_000)
  async processQueue(): Promise<void> {
    if (this.processing || !this.password) return;
    this.processing = true;
    try {
      for (;;) {
        const now = new Date();
        const [hour, day] = await Promise.all([
          this.prisma.emailQueue.aggregate({ _sum: { recipients: true }, where: { status: 'SENT', sentAt: { gte: new Date(now.getTime() - HOUR) } } }),
          this.prisma.emailQueue.aggregate({ _sum: { recipients: true }, where: { status: 'SENT', sentAt: { gte: new Date(now.getTime() - DAY) } } }),
        ]);
        const free = Math.min(HOURLY_LIMIT - (hour._sum.recipients ?? 0), DAILY_LIMIT - (day._sum.recipients ?? 0));
        if (free <= 0) return;

        const item = await this.prisma.emailQueue.findFirst({
          where: { status: 'PENDING', nextAttempt: { lte: now } },
          orderBy: { createdAt: 'asc' },
        });
        if (!item) return;
        // správa s viac príjemcami, ako je voľný limit, počká (aby sa limit neprekročil)
        if (item.recipients > free) return;

        try {
          await this.getTransporter().sendMail({
            from: this.from,
            to: item.to,
            subject: item.subject,
            html: item.html,
            ...(item.replyTo ? { replyTo: item.replyTo } : {}),
          });
          await this.prisma.emailQueue.update({
            where: { id: item.id },
            data: { status: 'SENT', sentAt: new Date(), attempts: { increment: 1 }, lastError: null },
          });
        } catch (error) {
          const msg = error instanceof Error ? error.message : String(error);
          const attempts = item.attempts + 1;
          const failed = attempts >= MAX_ATTEMPTS;
          this.logger.warn(`SMTP e-mail „${item.subject}“ (pokus ${attempts}) zlyhal: ${msg}`);
          await this.prisma.emailQueue.update({
            where: { id: item.id },
            data: {
              attempts,
              lastError: msg.slice(0, 500),
              status: failed ? 'FAILED' : 'PENDING',
              nextAttempt: new Date(Date.now() + 60_000 * (RETRY_DELAYS_MIN[attempts - 1] ?? 60)),
            },
          });
          return;
        }
      }
    } catch (error) {
      this.logger.warn(`Spracovanie e-mailovej fronty zlyhalo: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.processing = false;
    }
  }

  /**
   * Upozornenie adminov na e-maily, ktoré neprešli ani po opakovaní.
   * Zlyhania sa zbierajú a posielajú súhrnne (najviac raz za 10 min).
   */
  @Interval(10 * 60 * 1000)
  async notifyAdminsAboutFailures(): Promise<void> {
    if (!this.password) return;
    try {
      const failed = await this.prisma.emailQueue.findMany({
        where: { status: 'FAILED', adminNotified: false },
        orderBy: { createdAt: 'asc' },
        take: 200,
      });
      if (failed.length === 0) return;
      await this.prisma.emailQueue.updateMany({
        where: { id: { in: failed.map((f) => f.id) } },
        data: { adminNotified: true },
      });
      // zlyhané upozornenie pre adminov už ďalšie upozornenie nespúšťa (žiadny cyklus)
      const items = failed.filter((f) => !f.isAlert);
      if (items.length === 0) return;

      const admins = await this.prisma.user.findMany({
        where: { roles: { some: { role: 'ADMIN' } }, isDemo: false },
        select: { id: true, email: true },
      });
      if (admins.length === 0) return;

      const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const fmt = (d: Date) => d.toLocaleString('sk-SK', { timeZone: 'Europe/Bratislava' });
      const rows = items
        .map(
          (f) =>
            `<tr><td>${fmt(f.createdAt)}</td><td>${esc(f.to.join(', '))}</td><td>${esc(f.subject)}</td><td>${esc(f.lastError ?? '')}</td></tr>`,
        )
        .join('');
      const html = `<p>Nasledujúce e-maily z portálu FKKNV sa nepodarilo odoslať ani po ${MAX_ATTEMPTS} pokusoch:</p>
<table border="1" cellpadding="4" cellspacing="0" style="border-collapse:collapse;font-size:13px">
<tr><th>Vytvorený</th><th>Príjemcovia</th><th>Predmet</th><th>Chyba</th></tr>${rows}</table>
<p>Skontrolujte adresy príjemcov, prípadne nastavenie SMTP (schránka ${esc(this.user)}).</p>`;
      const subject = `Neodoslané e-maily z portálu (${items.length})`;

      await this.push
        .notifyUsers(
          admins.map((a) => a.id),
          { title: subject, body: `${items.length} e-mail(ov) sa nepodarilo odoslať ani po opakovaní. Podrobnosti sú v e-maile.` },
        )
        .catch(() => undefined);
      const emails = admins.map((a) => a.email).filter(Boolean);
      if (emails.length > 0) {
        await this.prisma.emailQueue.create({
          data: { to: emails, subject, html, recipients: emails.length, isAlert: true },
        });
        void this.processQueue();
      }
      this.logger.warn(`Admini upozornení na ${items.length} neodoslaných e-mailov.`);
    } catch (error) {
      this.logger.warn(`Upozornenie adminov zlyhalo: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /** Čistenie: odoslané e-maily staršie ako 30 dní sa zmažú. */
  @Interval(6 * HOUR)
  async cleanup(): Promise<void> {
    await this.prisma.emailQueue
      .deleteMany({ where: { status: { in: ['SENT', 'FAILED'] }, createdAt: { lt: new Date(Date.now() - 30 * DAY) } } })
      .catch(() => undefined);
  }
}
