import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { YoutubeModule } from '../youtube/youtube.module';
import { BingoController } from './bingo.controller';
import { BingoService } from './bingo.service';
import { Room, RoomSchema } from './schemas/room.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Room.name, schema: RoomSchema }]),
    AuthModule,
    YoutubeModule,
  ],
  controllers: [BingoController],
  providers: [BingoService],
})
export class BingoModule {}
