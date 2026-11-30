import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { GreetingsController } from './greetings.controller';
import { GreetingsService } from './greetings.service';

@Module({
  imports: [NotificationsModule],
  providers: [GreetingsService],
  controllers: [GreetingsController],
  exports: [GreetingsService],
})
export class GreetingsModule {}
