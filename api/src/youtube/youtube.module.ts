import { Module } from '@nestjs/common';
import { SessionModule } from '../auth/session.module';
import { UsersModule } from '../users/users.module';
import { YoutubeController } from './youtube.controller';
import { YoutubeService } from './youtube.service';

@Module({
  imports: [SessionModule, UsersModule],
  controllers: [YoutubeController],
  providers: [YoutubeService],
  exports: [YoutubeService],
})
export class YoutubeModule {}
