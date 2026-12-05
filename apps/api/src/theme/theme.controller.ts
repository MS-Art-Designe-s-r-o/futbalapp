import { Body, Controller, Get, Put } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { ThemeService } from './theme.service';

/** Sezónna téma: čítanie pre každého prihláseného, zmena režimu len ADMIN a vedúci klubu. */
@Controller('theme')
export class ThemeController {
  constructor(private readonly theme: ThemeService) {}

  @Get()
  current() {
    return this.theme.current();
  }

  @Put()
  @Roles('ADMIN', 'MANAGER')
  set(@Body() body: { mode?: string }) {
    return this.theme.setMode(body?.mode);
  }
}
