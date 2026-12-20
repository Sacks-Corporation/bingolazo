import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isObjectIdOrHexString, Types, type Model } from 'mongoose';
import { isDuplicateKeyError } from '../database/duplicate-key-error';
import { YoutubeService, type Playlist } from '../youtube/youtube.service';
import type { CreateRoomDto } from './dto/create-room.dto';
import type { GameDuration } from './game-settings';
import { generateRoomCode } from './room-code';
import type { Game } from './schemas/game.schema';
import type { CardType, Player } from './schemas/player.schema';
import { Room } from './schemas/room.schema';

const ROOM_NOT_FOUND = 'La sala no existe o ya venció.';

// Los primeros intentos usan una palabra sola; el resto le agrega un número.
export const WORD_ONLY_ATTEMPTS = 5;
export const MAX_CODE_ATTEMPTS = 15;

/** Lo que se devuelve al crear la sala. */
export interface RoomResult {
  id: string;
  code: string;
  game: Omit<Game, 'playlistTitle' | 'videoCount'>;
}

/** Lo mínimo para mostrar la sala de espera. */
export interface RoomSummary {
  code: string;
  playlistTitle: string;
  videoCount: number;
  duration: GameDuration;
}

/** Lo que se muestra de un jugador. */
export interface PlayerSummary {
  id: string;
  name: string;
  cardType: CardType;
}

/** Un jugador y la sala a la que pertenece. */
export interface PlayerSession extends PlayerSummary {
  roomId: string;
  roomCode: string;
}

function toPlayerSummary({ _id, name, cardType }: Player): PlayerSummary {
  return { id: _id.toString(), name, cardType };
}

function toRoomResult(room: Room & { _id: Types.ObjectId }): RoomResult {
  const { status, playlistId, interval, duration, size } = room.game;

  return {
    id: room._id.toString(),
    code: room.code,
    game: { status, playlistId, interval, duration, size },
  };
}

@Injectable()
export class BingoService {
  constructor(
    @InjectModel(Room.name) private readonly roomModel: Model<Room>,
    private readonly youtube: YoutubeService,
  ) {}

  /** Crea una sala con una partida lista para empezar. */
  async createRoom(hostId: string, dto: CreateRoomDto): Promise<RoomResult> {
    const playlist = await this.getUsablePlaylist(hostId, dto);
    const { playlistId, interval, duration, size } = dto;

    return this.saveWithFreeCode({
      hostId: new Types.ObjectId(hostId),
      game: {
        status: 'waiting',
        playlistId,
        playlistTitle: playlist.title,
        videoCount: playlist.videoCount,
        interval,
        duration,
        size,
      },
    });
  }

  /** Datos de una sala del anfitrión. Las ajenas responden como inexistentes. */
  async getRoom(hostId: string, roomId: string): Promise<RoomSummary> {
    const room = await this.findHostRoom(hostId, roomId);

    if (!room) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    const { playlistTitle, videoCount, duration } = room.game;

    return { code: room.code, playlistTitle, videoCount, duration };
  }

  /** Jugadores de una sala del anfitrión, en orden de llegada. */
  async getPlayers(hostId: string, roomId: string): Promise<PlayerSummary[]> {
    const room = await this.findHostRoom(hostId, roomId);

    if (!room) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    return room.players.map(toPlayerSummary);
  }

  /**
   * Inicia la partida de una sala del anfitrión. Si ya estaba en juego no hace
   * nada: así se puede repetir el pedido cuando se pierde la respuesta.
   */
  async startGame(hostId: string, roomId: string): Promise<void> {
    if (!isObjectIdOrHexString(roomId)) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    // Las condiciones van en el filtro para que comprobar y cambiar el estado
    // sea una sola operación. `players.0` existe si hay al menos un jugador.
    const started = await this.roomModel
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(roomId),
          hostId: new Types.ObjectId(hostId),
          'game.status': 'waiting',
          'players.0': { $exists: true },
        },
        { $set: { 'game.status': 'playing' } },
        { projection: { _id: 1 }, runValidators: true },
      )
      .lean()
      .exec();

    if (started) {
      return;
    }

    const room = await this.findHostRoom(hostId, roomId);

    if (!room) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    if (room.game.status === 'finished') {
      throw new ConflictException('La partida ya terminó.');
    }

    if (room.game.status === 'waiting') {
      throw new ConflictException('Todavía no entró ningún jugador.');
    }
  }

  /** Si la sala existe y es de ese anfitrión. No lanza si no. */
  async isHostOfRoom(hostId: string, roomId: string): Promise<boolean> {
    return (await this.findHostRoom(hostId, roomId)) !== null;
  }

  /** Suma un jugador a la sala que tiene ese código. */
  async addPlayer(
    code: string,
    { name, cardType }: Pick<Player, 'name' | 'cardType'>,
  ): Promise<PlayerSession> {
    const player: Player = { _id: new Types.ObjectId(), name, cardType };
    const room = await this.roomModel
      .findOneAndUpdate(
        { code },
        { $push: { players: player } },
        { projection: { _id: 1 }, runValidators: true },
      )
      .lean()
      .exec();

    if (!room) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    return {
      ...toPlayerSummary(player),
      roomId: room._id.toString(),
      roomCode: code,
    };
  }

  /** Un jugador de una sala, o `null` si la sala o el jugador ya no están. */
  async findPlayer(
    roomId: string,
    playerId: string,
  ): Promise<PlayerSession | null> {
    if (!isObjectIdOrHexString(roomId) || !isObjectIdOrHexString(playerId)) {
      return null;
    }

    // `players.$` trae solo al jugador buscado.
    const room = await this.roomModel
      .findOne(
        {
          _id: new Types.ObjectId(roomId),
          'players._id': new Types.ObjectId(playerId),
        },
        { code: 1, 'players.$': 1 },
      )
      .lean()
      .exec();
    const player = room?.players[0];

    return player
      ? { ...toPlayerSummary(player), roomId, roomCode: room.code }
      : null;
  }

  // Los ids que no son válidos o de salas ajenas dan `null`, igual que las
  // salas que no existen.
  private async findHostRoom(hostId: string, roomId: string) {
    if (!isObjectIdOrHexString(roomId)) {
      return null;
    }

    return this.roomModel
      .findOne({
        _id: new Types.ObjectId(roomId),
        hostId: new Types.ObjectId(hostId),
      })
      .lean()
      .exec();
  }

  // La playlist pudo cambiar desde que la web la mostró.
  private async getUsablePlaylist(
    hostId: string,
    { playlistId, size }: CreateRoomDto,
  ): Promise<Playlist> {
    const playlist = await this.youtube.getPlaylist(hostId, playlistId);

    if (playlist.privacy === 'private') {
      throw new UnprocessableEntityException(
        'La playlist es privada y no se puede reproducir.',
      );
    }

    const requiredSongs = size * size;

    if (playlist.videoCount < requiredSongs) {
      throw new UnprocessableEntityException(
        `La playlist tiene ${playlist.videoCount} videos y un cartón de ${size} × ${size} necesita al menos ${requiredSongs}.`,
      );
    }

    return playlist;
  }

  // El índice único de `code` decide si está libre: consultarlo antes no
  // alcanzaría, porque dos salas podrían tomar el mismo a la vez.
  private async saveWithFreeCode(
    room: Pick<Room, 'hostId' | 'game'>,
  ): Promise<RoomResult> {
    for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
      const code = generateRoomCode(attempt >= WORD_ONLY_ATTEMPTS);

      try {
        return toRoomResult(await this.roomModel.create({ ...room, code }));
      } catch (error) {
        if (!isDuplicateKeyError(error)) {
          throw error;
        }
      }
    }

    throw new ServiceUnavailableException(
      'No pudimos generar un código para la sala. Probá de nuevo.',
    );
  }
}
