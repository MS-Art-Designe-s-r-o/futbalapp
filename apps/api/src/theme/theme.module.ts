import { Module } from '@nestjs/common';
import { ThemeController } from './theme.controller';
import { ThemeService } from './theme.service';

@Module({ providers: [ThemeService], controllers: [ThemeController] })
export class ThemeModule {}
