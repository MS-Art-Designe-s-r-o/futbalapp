import { BadRequestException, Injectable } from '@nestjs/common';
import { isThemeMode, resolveThemeSeason, type ThemeMode } from '@fkknv/shared';
import { PrismaService } from '../prisma/prisma.service';

const KEY = 'seasonalTheme';

/** Sezónna téma portálu a aplikácie: režim (AUTO / zima / … / OFF) uložený v nastaveniach klubu. */
@Injectable()
export class ThemeService {
  constructor(private readonly prisma: PrismaService) {}

  async mode(): Promise<ThemeMode> {
    const row = await this.prisma.clubSetting.findUnique({ where: { key: KEY } });
    return isThemeMode(row?.value) ? row!.value : 'AUTO';
  }

  /** Aktuálny stav pre klienta: zvolený režim a téma, ktorá sa má teraz zobraziť (null = žiadna). */
  async current(now: Date = new Date()) {
    const mode = await this.mode();
    return { mode, season: resolveThemeSeason(mode, now) };
  }

  async setMode(mode: unknown) {
    if (!isThemeMode(mode)) throw new BadRequestException('Neplatný režim témy');
    await this.prisma.clubSetting.upsert({ where: { key: KEY }, create: { key: KEY, value: mode }, update: { value: mode } });
    return this.current();
  }
}
