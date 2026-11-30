import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { GreetingsService } from './greetings.service';

@Module({
  imports: [NotificationsModule],
  providers: [GreetingsService],
  exports: [GreetingsService],
})
export class GreetingsModule {}
