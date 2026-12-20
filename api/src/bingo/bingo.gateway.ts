import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { findUserByToken } from '../auth/user-from-token';
import { UsersService } from '../users/users.service';
import {
  BingoService,
  type PlayerSession,
  type PlayerSummary,
} from './bingo.service';

export const UNAUTHORIZED_ERROR = 'unauthorized';
export const INTERNAL_ERROR = 'internal';

/** Lo que recibe el anfitrión cuando entra un jugador a su sala. */
export interface PlayerJoinedEvent {
  roomId: string;
  player: PlayerSummary;
}

/**
 * Avisa a la web del anfitrión lo que pasa en su sala. Solo el anfitrión
 * puede conectarse (con su JWT en `auth.token`) y escuchar su propia sala.
 */
@WebSocketGateway()
export class BingoGateway implements OnGatewayInit {
  @WebSocketServer() server!: Server;

  private readonly logger = new Logger(BingoGateway.name);

  constructor(
    private readonly bingo: BingoService,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
  ) {}

  // La autenticación va en un middleware y no en `handleConnection`: así el
  // socket no recibe ningún mensaje antes de que se sepa quién es.
  afterInit(server: Server): void {
    server.use((socket, next) => {
      const token: unknown = socket.handshake.auth.token;

      if (typeof token !== 'string' || token === '') {
        next(new Error(UNAUTHORIZED_ERROR));
        return;
      }

      findUserByToken(token, this.jwt, this.users).then(
        (user) => {
          if (!user) {
            next(new Error(UNAUTHORIZED_ERROR));
            return;
          }

          socket.data.userId = user._id.toString();
          next();
        },
        // Una falla de la base no es un token inválido: se loguea y al cliente
        // le llega un error genérico.
        (error: unknown) => {
          this.logger.error('No se pudo validar una conexión.', error);
          next(new Error(INTERNAL_ERROR));
        },
      );
    });
  }

  /**
   * Suma al anfitrión al grupo de su sala. La respuesta es el ack. Si falla la
   * base no se responde `ok: false`: sin ack, la web reintenta.
   */
  @SubscribeMessage('join-room')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() roomId: unknown,
  ): Promise<{ ok: boolean }> {
    const userId: unknown = client.data.userId;

    if (
      typeof roomId !== 'string' ||
      typeof userId !== 'string' ||
      !(await this.bingo.isHostOfRoom(userId, roomId))
    ) {
      return { ok: false };
    }

    await client.join(roomId);

    return { ok: true };
  }

  notifyPlayerJoined({ roomId, id, name, cardType }: PlayerSession): void {
    const event: PlayerJoinedEvent = {
      roomId,
      player: { id, name, cardType },
    };

    this.server.to(roomId).emit('player-joined', event);
  }
}
