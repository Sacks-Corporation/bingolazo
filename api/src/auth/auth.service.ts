import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { BingoGateway } from '../bingo/bingo.gateway';
import { BingoService } from '../bingo/bingo.service';
import { ROOM_TTL_SECONDS } from '../bingo/schemas/room.schema';
import { UsersService } from '../users/users.service';
import { toAuthPlayer, type AuthPlayer } from './auth-player';
import { PLAYER_AUDIENCE } from './auth.constants';
import { toAuthUser, type AuthUser } from './auth-user';
import type { RegisterPlayerDto } from './dto/register-player.dto';
import { GoogleAuthService } from './google-auth.service';

export interface AuthResult {
  token: string;
  user: AuthUser;
}

/** Lo que recibe un jugador al entrar a una sala. */
export interface PlayerAuthResult {
  token: string;
  player: AuthPlayer;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly googleAuth: GoogleAuthService,
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly bingo: BingoService,
    private readonly bingoGateway: BingoGateway,
  ) {}

  /** Sirve para registrarse y para ingresar: crea al usuario si no existe. */
  async loginWithGoogle(code: string): Promise<AuthResult> {
    const { profile, youtubeRefreshToken } =
      await this.googleAuth.exchangeCode(code);
    const user = await this.users.upsertFromGoogle(
      profile,
      youtubeRefreshToken,
    );
    const token = await this.jwt.signAsync({ sub: user._id.toString() });

    return { token, user: toAuthUser(user) };
  }

  /** Suma al jugador a la sala, sin crear un usuario, y le da su token. */
  async registerPlayer({
    code,
    name,
    cardType,
  }: RegisterPlayerDto): Promise<PlayerAuthResult> {
    const player = await this.bingo.addPlayer(code, {
      name,
      cardType,
    });
    this.bingoGateway.notifyPlayerJoined(player);
    // Lleva el id de la sala y no el código, que se reutiliza cuando vence.
    const token = await this.jwt.signAsync(
      { sub: player.id, roomId: player.roomId },
      { audience: PLAYER_AUDIENCE, expiresIn: ROOM_TTL_SECONDS },
    );

    return { token, player: toAuthPlayer(player) };
  }
}
