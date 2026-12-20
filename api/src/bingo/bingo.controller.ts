import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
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
  type PlayerSummary,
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

  @Get('rooms/:id/players')
  @UseGuards(JwtAuthGuard)
  getPlayers(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<PlayerSummary[]> {
    return this.bingo.getPlayers(request.user._id.toString(), id);
  }

  @Post('rooms/:id/start')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  startGame(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<void> {
    return this.bingo.startGame(request.user._id.toString(), id);
  }
}
