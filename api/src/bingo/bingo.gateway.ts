import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayConnection,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { findPlayerByToken } from '../auth/player-from-token';
import { findUserByToken } from '../auth/user-from-token';
import { UsersService } from '../users/users.service';
import {
  BingoService,
  type PlaybackChangedEvent,
  type PlayerInGame,
  type PlayerSession,
  type PlayerSummary,
} from './bingo.service';

export const UNAUTHORIZED_ERROR = 'unauthorized';
export const INTERNAL_ERROR = 'internal';
/** Veces que se relee el avance si cambia mientras se lee. */
export const MAX_PLAYBACK_READS = 3;

/** El ack de `bingo`. */
export interface BingoAck {
  ok: boolean;
  /** `too-early`: todavía no sonaron canciones para completar un cartón. */
  reason?: 'too-early';
}

/** Lo que recibe el anfitrión cuando un jugador canta bingo. */
export interface BingoCalledEvent {
  roomId: string;
  player: PlayerSummary;
}

/** Lo que recibe el anfitrión cuando un jugador cancela su bingo. */
export interface BingoCancelledEvent {
  roomId: string;
  playerId: string;
}

/** Lo que recibe el anfitrión cuando entra un jugador a su sala. */
export interface PlayerJoinedEvent {
  roomId: string;
  player: PlayerSummary;
}

/** Grupo de los jugadores de una sala. El del anfitrión es el id de la sala. */
export function playersGroup(roomId: string): string {
  return `players:${roomId}`;
}

/**
 * Avisa lo que pasa en una sala. Se conectan con su token en `auth.token`:
 * - El anfitrión, que se suma con `join-room` al grupo de su propia sala.
 * - Los jugadores, que quedan solos en el grupo de los jugadores de su sala.
 */
@WebSocketGateway()
export class BingoGateway implements OnGatewayInit, OnGatewayConnection {
  @WebSocketServer() server!: Server;

  private readonly logger = new Logger(BingoGateway.name);
  // Cuántos avances se avisaron, de cualquier sala: dice si hubo uno mientras
  // se leía de la base.
  private playbackVersion = 0;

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

      this.identify(token).then(
        (identity) => {
          if (!identity) {
            next(new Error(UNAUTHORIZED_ERROR));
            return;
          }

          Object.assign(socket.data, identity);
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
   * Suma al jugador al grupo de su sala. Si la partida ya había empezado (se
   * conectó tarde o recargó la página) se lo avisa enseguida, con por dónde
   * va: se entra al grupo antes de consultar, así que el aviso no se pierde en
   * ningún orden.
   */
  async handleConnection(client: Socket): Promise<void> {
    const roomId: unknown = client.data.roomId;

    if (typeof roomId !== 'string') {
      return;
    }

    try {
      await client.join(playersGroup(roomId));

      const playback = await this.readPlayback(roomId);

      // Solo hay avance si la partida está en juego.
      if (playback) {
        client.emit('game-started');
        client.emit('playback-changed', playback);
      }
    } catch (error) {
      this.logger.error('No se pudo sumar a un jugador a su sala.', error);
      client.disconnect();
    }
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

  /**
   * Un jugador canta bingo: queda pendiente en la partida y se le avisa al
   * anfitrión. Se guarda antes de avisar: así no se pierde si el anfitrión está
   * verificando otro, recargando la página o sin conexión. Si falla
   * la base no se responde `ok: false`: sin ack, la app reintenta.
   *
   * Un ganador ya guardado no vuelve a cantar: se le responde `ok: true`, para
   * que la app siga mostrando que ganó, sin avisarle al anfitrión.
   *
   * Con cartón físico, antes de que suenen canciones suficientes para completar
   * uno se rechaza sin avisar: la música no se detiene.
   */
  @SubscribeMessage('bingo')
  async handleBingo(@ConnectedSocket() client: Socket): Promise<BingoAck> {
    const player = await this.findCaller(client);

    if (!player) {
      return { ok: false };
    }

    if (player.isWinner) {
      return { ok: true };
    }

    if (!player.canCallBingo) {
      return { ok: false, reason: 'too-early' };
    }

    const { roomId, id, name, cardType } = player;

    if (!(await this.bingo.addCall(roomId, id))) {
      return { ok: false };
    }

    const event: BingoCalledEvent = {
      roomId,
      player: { id, name, cardType },
    };

    this.server.to(roomId).emit('bingo-called', event);

    return { ok: true };
  }

  /** El jugador se equivocó: su bingo deja de estar pendiente y se avisa. */
  @SubscribeMessage('cancel-bingo')
  async handleCancelBingo(
    @ConnectedSocket() client: Socket,
  ): Promise<{ ok: boolean }> {
    const player = await this.findCaller(client);

    if (!player) {
      return { ok: false };
    }

    await this.bingo.cancelCall(player.roomId, player.id);

    const event: BingoCancelledEvent = {
      roomId: player.roomId,
      playerId: player.id,
    };

    this.server.to(player.roomId).emit('bingo-cancelled', event);

    return { ok: true };
  }

  notifyPlayerJoined({ roomId, id, name, cardType }: PlayerSession): void {
    const event: PlayerJoinedEvent = {
      roomId,
      player: { id, name, cardType },
    };

    this.server.to(roomId).emit('player-joined', event);
  }

  notifyGameStarted(roomId: string): void {
    this.server.to(playersGroup(roomId)).emit('game-started');
  }

  notifyPlaybackChanged(roomId: string, event: PlaybackChangedEvent): void {
    this.playbackVersion++;
    this.server.to(playersGroup(roomId)).emit('playback-changed', event);
  }

  // Si se avisa un cambio mientras se lee, el jugador ya lo recibió y lo leído
  // puede ser anterior: mandarlo lo dejaría atrasado.
  private async readPlayback(
    roomId: string,
  ): Promise<PlaybackChangedEvent | null> {
    let playback: PlaybackChangedEvent | null = null;

    for (let read = 0; read < MAX_PLAYBACK_READS; read++) {
      const version = this.playbackVersion;
      playback = await this.bingo.getPlaybackEvent(roomId);

      if (version === this.playbackVersion) {
        break;
      }
    }

    return playback;
  }

  // Solo un jugador que sigue en la sala y con la partida en juego puede
  // cantar bingo. El anfitrión no tiene `playerId` en el socket.
  private findCaller(client: Socket): Promise<PlayerInGame | null> {
    const { playerId, roomId } = client.data as {
      playerId?: unknown;
      roomId?: unknown;
    };

    if (typeof playerId !== 'string' || typeof roomId !== 'string') {
      return Promise.resolve(null);
    }

    return this.bingo.findPlayerInGame(roomId, playerId);
  }

  // Primero se prueba como jugador: su token lleva `audience` y el del
  // anfitrión no, así que no hay forma de confundirlos.
  private async identify(
    token: string,
  ): Promise<{ userId: string } | { playerId: string; roomId: string } | null> {
    const player = await findPlayerByToken(token, this.jwt, this.bingo);

    if (player) {
      return { playerId: player.id, roomId: player.roomId };
    }

    const user = await findUserByToken(token, this.jwt, this.users);

    return user ? { userId: user._id.toString() } : null;
  }
}
