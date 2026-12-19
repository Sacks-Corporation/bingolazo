import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../auth/guards/jwt-auth.guard';
import { BingoService, type RoomResult } from './bingo.service';
import { CreateRoomDto } from './dto/create-room.dto';

@Controller('bingo')
export class BingoController {
  constructor(private readonly bingo: BingoService) {}

  // El guard va en el método: los jugadores de `app` no tienen sesión.
  @Post('rooms')
  @UseGuards(JwtAuthGuard)
  createRoom(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateRoomDto,
  ): Promise<RoomResult> {
    return this.bingo.createRoom(request.user._id.toString(), dto);
  }
}
