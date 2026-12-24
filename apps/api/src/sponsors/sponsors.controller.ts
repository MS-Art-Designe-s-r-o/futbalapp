import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { SponsorsService, type SponsorInput } from './sponsors.service';
import { Roles } from '../auth/roles.decorator';

/** Správa sponzorov (vedenie klubu). Verejné čítanie je v PublicController (/public/sponsors). */
@Controller('sponsors')
@Roles('ADMIN', 'MANAGER')
export class SponsorsController {
  constructor(private readonly service: SponsorsService) {}

  @Get()
  list() {
    return this.service.listAll();
  }

  @Post()
  create(@Body() body: SponsorInput) {
    return this.service.create(body ?? {});
  }

  /** Návrh názvu a loga podľa webovej adresy sponzora (nič neukladá). */
  @Post('from-web')
  fromWeb(@Body() body: { url?: string }) {
    return this.service.fromWeb(body?.url);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: SponsorInput) {
    return this.service.update(id, body ?? {});
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
