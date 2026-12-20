import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../auth/guards/jwt-auth.guard';
import {
  BingoService,
  type RoomResult,
  type RoomSummary,
} from './bingo.service';
import { CreateRoomDto } from './dto/create-room.dto';

@Controller('bingo')
export class BingoController {
  constructor(private readonly bingo: BingoService) {}

  // Los guards van en el método: los endpoints de `web` usan JwtAuthGuard y los
  // de `app`, PlayerGuard.
  @Post('rooms')
  @UseGuards(JwtAuthGuard)
  createRoom(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateRoomDto,
  ): Promise<RoomResult> {
    return this.bingo.createRoom(request.user._id.toString(), dto);
  }

  @Get('rooms/:id')
  @UseGuards(JwtAuthGuard)
  getRoom(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<RoomSummary> {
    return this.bingo.getRoom(request.user._id.toString(), id);
  }
}
