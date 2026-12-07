import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { LostFoundService, type LostItemInput } from './lost-found.service';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';

/** Straty a nálezy: čítanie a „Je to naše" pre všetkých prihlásených, pridanie/vybavenie len tréner a vedenie. */
@Controller('lost-found')
export class LostFoundController {
  constructor(private readonly service: LostFoundService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.service.list(user);
  }

  @Post()
  @Roles('ADMIN', 'MANAGER', 'COACH', 'GK_COACH')
  create(@Body() body: LostItemInput, @CurrentUser() user: AuthUser) {
    return this.service.create(body ?? {}, user);
  }

  @Post(':id/claim')
  claim(@Param('id') id: string, @Body() body: { note?: string | null }, @CurrentUser() user: AuthUser) {
    return this.service.claim(id, body?.note, user);
  }

  @Post(':id/picked-up')
  @Roles('ADMIN', 'MANAGER', 'COACH', 'GK_COACH')
  pickUp(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.pickUp(id, user);
  }

  @Delete(':id')
  @Roles('ADMIN', 'MANAGER', 'COACH', 'GK_COACH')
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.remove(id, user);
  }
}
