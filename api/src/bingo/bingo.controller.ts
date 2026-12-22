import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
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
  type BingoVerification,
  type GameSongs,
  type PendingBingos,
  type PlayerCard,
  type PlayerSummary,
  type RoomResult,
  type RoomSummary,
} from './bingo.service';
import { CreateRoomDto } from './dto/create-room.dto';
import { UpdatePlaybackDto } from './dto/update-playback.dto';
import { VerifyBingoDto } from './dto/verify-bingo.dto';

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
    const playback = await this.bingo.startGame(
      request.user._id.toString(),
      id,
    );
    // También al repetir el pedido: avisar de nuevo no cambia nada en `app`.
    this.gateway.notifyGameStarted(id);
    this.gateway.notifyPlaybackChanged(id, playback);
  }

  @Get('rooms/:id/songs')
  @UseGuards(JwtAuthGuard)
  getGameSongs(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<GameSongs> {
    return this.bingo.getGameSongs(request.user._id.toString(), id);
  }

  @Put('rooms/:id/playback')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  async savePlayback(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdatePlaybackDto,
  ): Promise<void> {
    const playback = await this.bingo.savePlayback(
      request.user._id.toString(),
      id,
      dto,
    );
    this.gateway.notifyPlaybackChanged(id, playback);
  }

  // Es un POST por el cuerpo, pero no crea ni cambia nada: por eso el 200.
  @Post(':id/verify')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  verifyBingo(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() { playerId }: VerifyBingoDto,
  ): Promise<BingoVerification> {
    return this.bingo.verifyBingo(request.user._id.toString(), id, playerId);
  }

  @Post(':id/winners')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  saveWinner(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() { playerId }: VerifyBingoDto,
  ): Promise<void> {
    return this.bingo.saveWinner(request.user._id.toString(), id, playerId);
  }

  // Los bingos que falta resolver, en orden de llegada.
  @Get(':id/calls')
  @UseGuards(JwtAuthGuard)
  getPendingBingos(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<PendingBingos> {
    return this.bingo.getPendingBingos(request.user._id.toString(), id);
  }

  @Delete(':id/calls/:playerId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  dismissBingo(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('playerId') playerId: string,
  ): Promise<void> {
    return this.bingo.dismissBingo(request.user._id.toString(), id, playerId);
  }

  // Las canciones del cartón del jugador, en el orden en que se muestran.
  @Get('app/songs')
  @UseGuards(PlayerGuard)
  getCard(@Req() request: PlayerRequest): Promise<PlayerCard> {
    return this.bingo.getCard(request.player);
  }
}
