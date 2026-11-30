import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { GreetingsService } from './greetings.service';

/** Narodeniny a meniny v kalendári: len krstné meno, druh a družstvo (bez veku a priezviska). */
@Controller('greetings')
export class GreetingsController {
  constructor(private readonly greetings: GreetingsService) {}

  @Get('calendar')
  calendar(@Query('from') from: string, @Query('to') to: string, @Query('team') team: string | undefined, @CurrentUser() user: AuthUser) {
    const re = /^\d{4}-\d{2}-\d{2}$/;
    if (!re.test(from ?? '') || !re.test(to ?? '')) throw new BadRequestException('Zadajte from a to vo formáte RRRR-MM-DD');
    const f = new Date(`${from}T00:00:00Z`);
    const t = new Date(`${to}T00:00:00Z`);
    if (Number.isNaN(f.getTime()) || Number.isNaN(t.getTime()) || t < f) throw new BadRequestException('Neplatné obdobie');
    return this.greetings.calendar(user, f, t, team || undefined);
  }
}
