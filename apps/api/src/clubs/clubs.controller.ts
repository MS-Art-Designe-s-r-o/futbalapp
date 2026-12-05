import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { ClubsService } from './clubs.service';
import { Roles } from '../auth/roles.decorator';
import { Public } from '../auth/public.decorator';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { isStaff } from '../auth/scope';

@Controller('clubs')
export class ClubsController {
  constructor(private readonly clubs: ClubsService) {}

  /** Zoznam klubov (súperov) s logami — pre našepkávač. */
  @Get()
  list() {
    return this.clubs.list();
  }

  @Post()
  @Roles('ADMIN', 'MANAGER', 'COACH')
  create(@Body() body: { name: string; logoUrl?: string; sportnetDomain?: string }) {
    return this.clubs.create(body);
  }

  /** Nahranie loga klubu (multipart: pole „file“ a „name“); klub sa podľa mena založí, ak ešte nie je v registri. */
  @Post('logo')
  @Roles('ADMIN', 'MANAGER', 'COACH')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 1_500_000, files: 1 } }))
  uploadLogo(
    @Body('name') name: string,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: { buffer: Buffer; size: number },
  ) {
    if (!file?.buffer) throw new BadRequestException('Chýba súbor (pole "file")');
    return this.clubs.setLogo(name, file, isStaff(user));
  }

  /** Verejné servírovanie nahratého loga (ako fotky: bez prihlásenia, <img> neposiela Authorization). */
  @Public()
  @Get(':id/logo')
  async logo(@Param('id') id: string, @Res() res: Response) {
    const logo = await this.clubs.getLogo(id);
    if (!logo) throw new NotFoundException('Logo neexistuje');
    res.setHeader('Content-Type', logo.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.end(Buffer.from(logo.data));
  }

  /** Premenovanie klubu (aj v už vytvorených zápasoch a turnajoch) — vedenie. */
  @Patch(':id')
  @Roles('ADMIN', 'MANAGER')
  rename(@Param('id') id: string, @Body() body: { name: string }) {
    return this.clubs.rename(id, body?.name);
  }

  /** Odstránenie loga klubu — vedenie. */
  @Delete(':id/logo')
  @Roles('ADMIN', 'MANAGER')
  removeLogo(@Param('id') id: string) {
    return this.clubs.removeLogo(id);
  }

  @Delete(':id')
  @Roles('ADMIN', 'MANAGER')
  remove(@Param('id') id: string) {
    return this.clubs.remove(id);
  }
}
