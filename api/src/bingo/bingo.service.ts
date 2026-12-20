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
import {
  YoutubeService,
  type Playlist,
  type Video,
} from '../youtube/youtube.service';
import { generateCards } from './card-generator';
import type { CreateRoomDto } from './dto/create-room.dto';
import type { GameDuration, GameSize } from './game-settings';
import { generateRoomCode } from './room-code';
import type { Game, GameStatus, Song } from './schemas/game.schema';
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
  game: Omit<Game, 'playlistTitle' | 'videoCount' | 'songs' | 'cards'>;
}

/** Una canción tal como la ve el jugador. */
export interface CardSong {
  /** Id del video de YouTube. */
  id: string;
  title: string;
}

/** El cartón de un jugador: `size` × `size` canciones, fila por fila. */
export interface PlayerCard {
  number: number;
  size: GameSize;
  songs: CardSong[];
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
   * Inicia la partida de una sala del anfitrión: toma las canciones que se
   * pueden reproducir de la playlist y arma un cartón para cada jugador. Si ya
   * estaba en juego no hace nada: así se puede repetir el pedido cuando se
   * pierde la respuesta.
   */
  async startGame(hostId: string, roomId: string): Promise<void> {
    const room = await this.findHostRoom(hostId, roomId);

    if (!room) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    const { status, playlistId, size } = room.game;

    if (status === 'playing') {
      return;
    }

    if (status === 'finished') {
      throw new ConflictException('La partida ya terminó.');
    }

    if (room.players.length === 0) {
      throw new ConflictException('Todavía no entró ningún jugador.');
    }

    const songs = await this.getPlayableSongs(hostId, playlistId, size);
    const cards = generateCards(songs.length, size * size, room.players.length);

    // El estado va en el filtro para que comprobar y cambiar sea una sola
    // operación. Quien entre entre la lectura y esta escritura recibe su
    // cartón al pedirlo (`getCard`).
    const started = await this.roomModel
      .findOneAndUpdate(
        { _id: room._id, 'game.status': 'waiting' },
        {
          $set: {
            'game.status': 'playing',
            'game.songs': songs,
            'game.cards': room.players.map(({ _id }, index) => ({
              playerId: _id,
              songs: cards[index],
            })),
          },
        },
        { projection: { _id: 1 }, runValidators: true },
      )
      .lean()
      .exec();

    if (started) {
      return;
    }

    // Otro pedido la cambió en el medio: si la inició, ya está.
    const current = await this.findHostRoom(hostId, roomId);

    if (!current) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    if (current.game.status !== 'playing') {
      throw new ConflictException('La partida ya terminó.');
    }
  }

  /**
   * El cartón del jugador. Quien entró con la partida ya empezada recibe uno
   * la primera vez que lo pide, y desde ahí es siempre el mismo.
   */
  async getCard({ id, roomId }: PlayerSession): Promise<PlayerCard> {
    const playerId = new Types.ObjectId(id);
    // Un reintento alcanza: si otro pedido le dio un cartón en el medio, la
    // segunda lectura ya lo encuentra.
    for (let attempt = 0; attempt < 2; attempt++) {
      const room = await this.roomModel
        .findOne({ _id: new Types.ObjectId(roomId) }, { game: 1 })
        .lean()
        .exec();

      if (!room) {
        throw new NotFoundException(ROOM_NOT_FOUND);
      }

      const { status, size, songs = [], cards = [] } = room.game;

      if (status === 'waiting') {
        throw new ConflictException('La partida todavía no empezó.');
      }

      const index = cards.findIndex((card) => card.playerId.equals(playerId));

      if (index >= 0) {
        return {
          number: index + 1,
          size,
          songs: cards[index].songs.map((position) => ({
            id: songs[position].videoId,
            title: songs[position].title,
          })),
        };
      }

      if (status === 'finished') {
        throw new ConflictException('La partida ya terminó.');
      }

      const [card] = generateCards(
        songs.length,
        size * size,
        1,
        cards.map((existing) => existing.songs),
      );

      await this.roomModel
        .findOneAndUpdate(
          {
            _id: room._id,
            'game.status': 'playing',
            'game.cards.playerId': { $ne: playerId },
          },
          { $push: { 'game.cards': { playerId, songs: card } } },
          { projection: { _id: 1 }, runValidators: true },
        )
        .lean()
        .exec();
    }

    throw new ServiceUnavailableException(
      'No pudimos armar tu cartón. Probá de nuevo.',
    );
  }

  /** Estado de la partida de una sala, o `null` si la sala no existe. */
  async getGameStatus(roomId: string): Promise<GameStatus | null> {
    if (!isObjectIdOrHexString(roomId)) {
      return null;
    }

    const room = await this.roomModel
      .findOne({ _id: new Types.ObjectId(roomId) }, { 'game.status': 1 })
      .lean()
      .exec();

    return room?.game.status ?? null;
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
  findPlayer(roomId: string, playerId: string): Promise<PlayerSession | null> {
    return this.findPlayerWhere(roomId, playerId, {});
  }

  /** Como `findPlayer`, pero solo si la partida de la sala está en juego. */
  findPlayerInGame(
    roomId: string,
    playerId: string,
  ): Promise<PlayerSession | null> {
    return this.findPlayerWhere(roomId, playerId, { 'game.status': 'playing' });
  }

  private async findPlayerWhere(
    roomId: string,
    playerId: string,
    filter: Record<string, unknown>,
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
          ...filter,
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

  // Las canciones se leen al iniciar y no al crear la sala: la playlist pudo
  // cambiar mientras se esperaba a los jugadores.
  private async getPlayableSongs(
    hostId: string,
    playlistId: string,
    size: GameSize,
  ): Promise<Song[]> {
    let videos: Video[];

    try {
      videos = await this.youtube.getPlaylistVideos(hostId, playlistId);
    } catch (error) {
      // Un 404 acá se confundiría con una sala que no existe.
      if (error instanceof NotFoundException) {
        throw new UnprocessableEntityException(
          'La playlist ya no existe o es privada.',
        );
      }

      throw error;
    }

    const requiredSongs = size * size;

    if (videos.length < requiredSongs) {
      throw new UnprocessableEntityException(
        `La playlist tiene ${videos.length} videos que se pueden reproducir y un cartón de ${size} × ${size} necesita al menos ${requiredSongs}.`,
      );
    }

    return videos.map(({ id, title }) => ({ videoId: id, title }));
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
