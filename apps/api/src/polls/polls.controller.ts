import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { PollsService, type PollInput } from './polls.service';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';

/** Ankety: vytvára vedenie (celý klub / družstvá) a tréner (svoje družstvá); hlasujú hráči a rodičia. */
@Controller('polls')
export class PollsController {
  constructor(private readonly service: PollsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.service.list(user);
  }

  @Post()
  @Roles('ADMIN', 'MANAGER', 'COACH')
  create(@Body() body: PollInput, @CurrentUser() user: AuthUser) {
    return this.service.create(body ?? {}, user);
  }

  @Post(':id/vote')
  vote(@Param('id') id: string, @Body() body: { optionId?: string }, @CurrentUser() user: AuthUser) {
    return this.service.vote(id, body?.optionId, user);
  }

  @Post(':id/close')
  @Roles('ADMIN', 'MANAGER', 'COACH')
  close(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.close(id, user);
  }

  @Post(':id/remind')
  @Roles('ADMIN', 'MANAGER', 'COACH')
  remind(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.remind(id, user);
  }

  @Delete(':id')
  @Roles('ADMIN', 'MANAGER', 'COACH')
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.remove(id, user);
  }
}
