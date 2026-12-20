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
import { PlayerGuard, type PlayerRequest } from '../auth/guards/player.guard';
import { BingoGateway } from './bingo.gateway';
import {
  BingoService,
  type PlayerCard,
  type PlayerSummary,
  type RoomResult,
  type RoomSummary,
} from './bingo.service';
import { CreateRoomDto } from './dto/create-room.dto';

@Controller('bingo')
export class BingoController {
  constructor(
    private readonly bingo: BingoService,
    private readonly gateway: BingoGateway,
  ) {}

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
  async startGame(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<void> {
    await this.bingo.startGame(request.user._id.toString(), id);
    // También al repetir el pedido: avisar de nuevo no cambia nada en `app`.
    this.gateway.notifyGameStarted(id);
  }

  // Las canciones del cartón del jugador, en el orden en que se muestran.
  @Get('app/songs')
  @UseGuards(PlayerGuard)
  getCard(@Req() request: PlayerRequest): Promise<PlayerCard> {
    return this.bingo.getCard(request.player);
  }
}
