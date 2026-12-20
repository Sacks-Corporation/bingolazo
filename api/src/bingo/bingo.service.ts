import {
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
import { Room } from './schemas/room.schema';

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
    const room = isObjectIdOrHexString(roomId)
      ? await this.roomModel
          .findOne({
            _id: new Types.ObjectId(roomId),
            hostId: new Types.ObjectId(hostId),
          })
          .lean()
          .exec()
      : null;

    if (!room) {
      throw new NotFoundException('La sala no existe o ya venció.');
    }

    const { playlistTitle, videoCount, duration } = room.game;

    return { code: room.code, playlistTitle, videoCount, duration };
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
