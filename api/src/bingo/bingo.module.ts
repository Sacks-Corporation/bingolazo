import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SessionModule } from '../auth/session.module';
import { YoutubeModule } from '../youtube/youtube.module';
import { BingoController } from './bingo.controller';
import { BingoGateway } from './bingo.gateway';
import { BingoService } from './bingo.service';
import { Room, RoomSchema } from './schemas/room.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Room.name, schema: RoomSchema }]),
    SessionModule,
    YoutubeModule,
  ],
  controllers: [BingoController],
  providers: [BingoService, BingoGateway],
  exports: [BingoService, BingoGateway],
})
export class BingoModule {}
