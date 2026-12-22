import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  isObjectIdOrHexString,
  Types,
  type Model,
  type UpdateQuery,
} from 'mongoose';
import { isDuplicateKeyError } from '../database/duplicate-key-error';
import {
  YoutubeService,
  type Playlist,
  type Video,
} from '../youtube/youtube.service';
import { generateCards, shuffle } from './card-generator';
import type { CreateRoomDto } from './dto/create-room.dto';
import type { UpdatePlaybackDto } from './dto/update-playback.dto';
import { pickFragmentStart } from './fragment-start';
import type { GameDuration, GameSize } from './game-settings';
import { generateRoomCode } from './room-code';
import type {
  Game,
  GameStatus,
  Playback,
  PlaybackPhase,
  Song,
} from './schemas/game.schema';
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
  game: Omit<
    Game,
    | 'playlistTitle'
    | 'videoCount'
    | 'songs'
    | 'cards'
    | 'playback'
    | 'winners'
    | 'calls'
    | 'roundWinner'
  >;
}

/** Lo que necesita la web para hacer sonar la partida. */
export interface GameSongs {
  duration: GameDuration;
  interval: number;
  /** En el orden en que suenan. */
  songs: (CardSong & { start: number })[];
  playback: Playback;
}

/**
 * Lo que se les informa a los jugadores de por dónde va la partida. No lleva
 * el título ni el id del video: el celular delataría la canción.
 */
export interface PlaybackChangedEvent {
  /** Número de la canción actual, desde 1. */
  song: number;
  total: number;
  phase: PlaybackPhase;
  isPaused: boolean;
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

interface VerificationBase {
  /** Número de la canción en la que está la partida, desde 1. */
  song: number;
  player: PlayerSummary;
  /** Si al ganar este jugador queda con quién seguir jugando. */
  canContinue: boolean;
}

/** El resultado de comparar el cartón de un jugador con lo que ya sonó. */
export interface DigitalVerification extends VerificationBase {
  cardType: 'digital';
  /** Si ya sonaron todas las canciones del cartón. */
  isValid: boolean;
  card: Omit<PlayerCard, 'songs'> & {
    songs: (CardSong & { isPlayed: boolean })[];
  };
}

/**
 * La API no conoce los cartones físicos: devuelve lo que ya sonó para que el
 * anfitrión lo compare con el papel.
 */
export interface PhysicalVerification extends VerificationBase {
  cardType: 'physical';
  /** `number` es el número de la canción en la partida, desde 1. */
  songs: (CardSong & { number: number })[];
}

export type BingoVerification = DigitalVerification | PhysicalVerification;

/** Los bingos que el anfitrión todavía no resolvió. */
export interface PendingBingos {
  /** En orden de llegada. */
  players: PlayerSummary[];
  /** El primero con un cartón válido desde que se detuvo la música. */
  winner: PlayerSummary | null;
  /** Si quedan jugadores para seguir la partida. */
  canResume: boolean;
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

/** Un jugador de una partida en juego. */
export interface PlayerInGame extends PlayerSession {
  /** Ya está guardado como ganador. */
  isWinner: boolean;
  /**
   * Con cartón físico, si ya sonaron canciones suficientes para completar uno.
   * Con cartón digital es siempre `true`: se comprueba el cartón al verificar.
   */
  canCallBingo: boolean;
}

// Lo que se lee de la partida cuando un jugador canta bingo.
type CallerGame = Pick<Game, 'winners' | 'size' | 'playback'>;

// Las salas iniciadas antes de guardar el avance no lo tienen: arrancan de cero.
function toPlayback(playback: Playback | undefined): Playback {
  const {
    current = 0,
    phase = 'playing',
    isPaused = false,
    elapsed = 0,
    played = [],
  } = playback ?? {};

  return { current, phase, isPaused, elapsed, played: [...played] };
}

function toPlaybackEvent(
  { current, phase, isPaused }: Playback,
  total: number,
): PlaybackChangedEvent {
  return { song: current + 1, total, phase, isPaused };
}

// La canción que está sonando también cuenta: el jugador la puede reconocer y
// completar su cartón antes de que se revele y pase a `played`.
function getSoundedSongs({ current, phase, played }: Playback): Set<number> {
  return new Set(phase === 'playing' ? [...played, current] : played);
}

// Bingo es el cartón completo: antes de que suenen tantas canciones como entran
// en uno, ningún cartón físico puede haber ganado.
function hasEnoughSongs({ size, playback }: Pick<Game, 'size' | 'playback'>) {
  return getSoundedSongs(toPlayback(playback)).size >= size * size;
}

function hasId(ids: Types.ObjectId[], id: Types.ObjectId): boolean {
  return ids.some((other) => other.equals(id));
}

// Los que cantaron y falta resolver, en orden de llegada.
function getCallers({ players, game }: Pick<Room, 'players' | 'game'>) {
  const { calls = [], winners = [] } = game;

  return calls.flatMap((id) =>
    hasId(winners, id) ? [] : players.filter(({ _id }) => _id.equals(id)),
  );
}

// Siguen en juego los que no ganaron, contando siempre al que canta: así repetir
// el pedido de un ganador ya guardado da lo mismo. Con 2, al ganar uno no queda
// con quién competir.
function canContinueAfter(
  players: Player[],
  winners: Types.ObjectId[],
  playerId: Types.ObjectId,
): boolean {
  const inGame = players.filter(
    ({ _id }) => _id.equals(playerId) || !hasId(winners, _id),
  );

  return inGame.length > 2;
}

// El cartón digital del jugador comparado con lo que ya sonó.
function checkCard(
  { songs = [], cards = [], playback }: Game,
  playerId: Types.ObjectId,
) {
  const index = cards.findIndex((card) => card.playerId.equals(playerId));

  if (index < 0) {
    throw new ConflictException('El jugador todavía no tiene un cartón.');
  }

  const sounded = getSoundedSongs(toPlayback(playback));
  const cardSongs = cards[index].songs.map((position) => ({
    id: songs[position].videoId,
    title: songs[position].title,
    isPlayed: sounded.has(position),
  }));

  return {
    number: index + 1,
    songs: cardSongs,
    isComplete: cardSongs.every(({ isPlayed }) => isPlayed),
  };
}

// Los endpoints del avance y la verificación solo sirven con la partida en juego.
function assertPlaying(status: GameStatus): void {
  if (status === 'waiting') {
    throw new ConflictException('La partida todavía no empezó.');
  }

  if (status === 'finished') {
    throw new ConflictException('La partida ya terminó.');
  }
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
   * pueden reproducir de la playlist, las mezcla y arma un cartón para cada
   * jugador. Si ya estaba en juego no cambia nada: así se puede repetir el
   * pedido cuando se pierde la respuesta. Devuelve por dónde va la partida.
   */
  async startGame(
    hostId: string,
    roomId: string,
  ): Promise<PlaybackChangedEvent> {
    const room = await this.findHostRoom(hostId, roomId);

    if (!room) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    const { status, playlistId, size, duration } = room.game;

    if (status === 'playing') {
      return this.toGameEvent(room.game);
    }

    if (status === 'finished') {
      throw new ConflictException('La partida ya terminó.');
    }

    if (room.players.length === 0) {
      throw new ConflictException('Todavía no entró ningún jugador.');
    }

    const videos = await this.getPlayableVideos(hostId, playlistId, size);
    // Se mezclan antes de armar los cartones, que guardan posiciones de esta
    // lista: su orden es el orden en que suenan.
    const songs: Song[] = shuffle(videos, Math.random).map(
      ({ id, title, length }) => ({
        videoId: id,
        title,
        start: pickFragmentStart(length, duration),
      }),
    );
    const playback = toPlayback(undefined);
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
            'game.playback': playback,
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
      return toPlaybackEvent(playback, songs.length);
    }

    // Otro pedido la cambió en el medio: si la inició, ya está.
    const current = await this.findHostRoom(hostId, roomId);

    if (!current) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    if (current.game.status !== 'playing') {
      throw new ConflictException('La partida ya terminó.');
    }

    return this.toGameEvent(current.game);
  }

  /** Las canciones de una partida en juego y por dónde va. */
  async getGameSongs(hostId: string, roomId: string): Promise<GameSongs> {
    const room = await this.findHostRoom(hostId, roomId);

    if (!room) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    const { status, duration, interval, songs = [], playback } = room.game;

    assertPlaying(status);

    return {
      duration,
      interval,
      songs: songs.map(({ videoId, title, start = 0 }) => ({
        id: videoId,
        title,
        start,
      })),
      playback: toPlayback(playback),
    };
  }

  /**
   * Guarda por dónde va la partida. Es la foto completa: repetir el pedido no
   * cambia nada y, si se pierde uno, el siguiente lo corrige.
   */
  async savePlayback(
    hostId: string,
    roomId: string,
    dto: UpdatePlaybackDto,
  ): Promise<PlaybackChangedEvent> {
    const room = await this.findHostRoom(hostId, roomId);

    if (!room) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    const { status, songs = [] } = room.game;

    assertPlaying(status);

    const playback = toPlayback(dto);

    if ([playback.current, ...playback.played].some((i) => i >= songs.length)) {
      throw new BadRequestException('Esa canción no está en la partida.');
    }

    await this.updatePlayingRoom(
      hostId,
      roomId,
      {
        $set: { 'game.playback': playback },
        // Al reanudar la música, el próximo bingo es de otra ronda.
        ...(playback.isPaused ? {} : { $unset: { 'game.roundWinner': 1 } }),
      },
      'No pudimos guardar el avance. Probá de nuevo.',
    );

    return toPlaybackEvent(playback, songs.length);
  }

  /**
   * Verifica el bingo de un jugador, sin cambiar nada. Con cartón digital
   * comprueba que ya hayan sonado todas las canciones de su cartón (en `app`
   * solo se canta con el cartón completo). Con cartón físico devuelve las que
   * sonaron, para que las compare el anfitrión.
   */
  async verifyBingo(
    hostId: string,
    roomId: string,
    playerId: string,
  ): Promise<BingoVerification> {
    const { room, player } = await this.findBingoCaller(
      hostId,
      roomId,
      playerId,
    );
    const { size, songs = [], winners = [] } = room.game;
    const playback = toPlayback(room.game.playback);
    const base = {
      song: playback.current + 1,
      player: toPlayerSummary(player),
      canContinue: canContinueAfter(room.players, winners, player._id),
    };

    if (player.cardType === 'physical') {
      const sounded = getSoundedSongs(playback);

      return {
        ...base,
        cardType: 'physical',
        songs: songs.flatMap(({ videoId, title }, position) =>
          sounded.has(position)
            ? [{ id: videoId, number: position + 1, title }]
            : [],
        ),
      };
    }

    const card = checkCard(room.game, player._id);

    return {
      ...base,
      cardType: 'digital',
      isValid: card.isComplete,
      card: { number: card.number, size, songs: card.songs },
    };
  }

  /**
   * Guarda a un jugador que completó su cartón y resuelve su bingo, para seguir
   * con el resto. El primero de la ronda queda como el ganador que se destaca.
   * Repetir el pedido no cambia nada. El cartón digital se vuelve a comprobar;
   * con el físico se confía en el anfitrión, siempre que hayan sonado canciones
   * suficientes para completarlo.
   */
  async saveWinner(
    hostId: string,
    roomId: string,
    playerId: string,
  ): Promise<void> {
    const { room, player } = await this.findBingoCaller(
      hostId,
      roomId,
      playerId,
    );

    const { winners = [], roundWinner } = room.game;
    // Con otro bingo pendiente se guarda igual: hay que verificarlo aunque la
    // partida no pueda seguir.
    const hasOtherCallers = getCallers(room).some(
      ({ _id }) => !_id.equals(player._id),
    );

    if (
      !hasOtherCallers &&
      !canContinueAfter(room.players, winners, player._id)
    ) {
      throw new ConflictException(
        'No quedan jugadores suficientes para seguir jugando.',
      );
    }

    if (
      player.cardType === 'digital' &&
      !checkCard(room.game, player._id).isComplete
    ) {
      throw new ConflictException('El cartón todavía no está completo.');
    }

    if (player.cardType === 'physical' && !hasEnoughSongs(room.game)) {
      throw new ConflictException(
        'Todavía no sonaron canciones suficientes para que haya bingo.',
      );
    }

    await this.updatePlayingRoom(
      hostId,
      roomId,
      {
        $addToSet: { 'game.winners': player._id },
        $pull: { 'game.calls': player._id },
        ...(roundWinner ? {} : { $set: { 'game.roundWinner': player._id } }),
      },
      'No pudimos guardar al ganador. Probá de nuevo.',
    );
  }

  /** Los bingos que falta resolver en una partida en juego. */
  async getPendingBingos(
    hostId: string,
    roomId: string,
  ): Promise<PendingBingos> {
    const room = await this.findHostRoom(hostId, roomId);

    if (!room) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    assertPlaying(room.game.status);

    const { winners = [], roundWinner } = room.game;
    const winner = room.players.find(({ _id }) => roundWinner?.equals(_id));
    const inGame = room.players.filter(({ _id }) => !hasId(winners, _id));

    return {
      players: getCallers(room).map(toPlayerSummary),
      winner: winner ? toPlayerSummary(winner) : null,
      // Sin ganadores se sigue siempre: se puede jugar de a uno.
      canResume: winners.length === 0 || inGame.length > 1,
    };
  }

  /**
   * El anfitrión descarta el bingo de un jugador, que sigue en juego y puede
   * volver a cantar. Repetir el pedido no cambia nada.
   */
  async dismissBingo(
    hostId: string,
    roomId: string,
    playerId: string,
  ): Promise<void> {
    if (!isObjectIdOrHexString(roomId)) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    if (!isObjectIdOrHexString(playerId)) {
      throw new NotFoundException('El jugador no está en la sala.');
    }

    await this.updatePlayingRoom(
      hostId,
      roomId,
      { $pull: { 'game.calls': new Types.ObjectId(playerId) } },
      'No pudimos descartar el bingo. Probá de nuevo.',
    );
  }

  /**
   * Suma el bingo de un jugador a los pendientes. Si ya estaba, conserva su
   * lugar. Devuelve si quedó: no, si la partida no está en juego, el jugador no
   * está en la sala o ya ganó.
   */
  async addCall(roomId: string, playerId: string): Promise<boolean> {
    const id = new Types.ObjectId(playerId);
    const saved = await this.roomModel
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(roomId),
          'players._id': id,
          'game.status': 'playing',
          'game.winners': { $ne: id },
        },
        { $addToSet: { 'game.calls': id } },
        { projection: { _id: 1 }, runValidators: true },
      )
      .lean()
      .exec();

    return saved !== null;
  }

  /** Saca de los pendientes el bingo que canceló un jugador, si estaba. */
  async cancelCall(roomId: string, playerId: string): Promise<void> {
    await this.roomModel
      .findOneAndUpdate(
        { _id: new Types.ObjectId(roomId) },
        { $pull: { 'game.calls': new Types.ObjectId(playerId) } },
        { projection: { _id: 1 }, runValidators: true },
      )
      .lean()
      .exec();
  }

  /** Por dónde va la partida de una sala, o `null` si no está en juego. */
  async getPlaybackEvent(roomId: string): Promise<PlaybackChangedEvent | null> {
    if (!isObjectIdOrHexString(roomId)) {
      return null;
    }

    const room = await this.roomModel
      .findOne(
        { _id: new Types.ObjectId(roomId) },
        { 'game.status': 1, 'game.songs.videoId': 1, 'game.playback': 1 },
      )
      .lean()
      .exec();

    return room?.game.status === 'playing' ? this.toGameEvent(room.game) : null;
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
    const found = await this.findPlayerWhere(roomId, playerId, {});

    return found?.session ?? null;
  }

  /** Como `findPlayer`, pero solo si la partida de la sala está en juego. */
  async findPlayerInGame(
    roomId: string,
    playerId: string,
  ): Promise<PlayerInGame | null> {
    const found = await this.findPlayerWhere(
      roomId,
      playerId,
      { 'game.status': 'playing' },
      { 'game.winners': 1, 'game.size': 1, 'game.playback': 1 },
    );

    if (!found?.game) {
      return null;
    }

    const { session, game } = found;

    return {
      ...session,
      isWinner: (game.winners ?? []).some((winner) => winner.equals(playerId)),
      canCallBingo: session.cardType === 'digital' || hasEnoughSongs(game),
    };
  }

  private async findPlayerWhere(
    roomId: string,
    playerId: string,
    filter: Record<string, unknown>,
    projection: Record<string, 1> = {},
  ): Promise<{ session: PlayerSession; game?: CallerGame } | null> {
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
        { code: 1, 'players.$': 1, ...projection },
      )
      // La proyección se arma en tiempo de ejecución: el tipo va a mano.
      .lean<Pick<Room, 'code' | 'players'> & { game?: CallerGame }>()
      .exec();
    const player = room?.players[0];

    return player
      ? {
          session: { ...toPlayerSummary(player), roomId, roomCode: room.code },
          game: room.game,
        }
      : null;
  }

  // La sala del anfitrión, con la partida en juego, y el jugador que cantó.
  private async findBingoCaller(
    hostId: string,
    roomId: string,
    playerId: string,
  ) {
    const room = await this.findHostRoom(hostId, roomId);

    if (!room) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    assertPlaying(room.game.status);

    const player = room.players.find(({ _id }) => _id.equals(playerId));

    if (!player) {
      throw new NotFoundException('El jugador no está en la sala.');
    }

    return { room, player };
  }

  // Modifica la sala del anfitrión solo si su partida está en juego. Si no se
  // pudo, informa por qué.
  private async updatePlayingRoom(
    hostId: string,
    roomId: string,
    update: UpdateQuery<Room>,
    failureMessage: string,
  ): Promise<void> {
    const saved = await this.roomModel
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(roomId),
          hostId: new Types.ObjectId(hostId),
          'game.status': 'playing',
        },
        update,
        { projection: { _id: 1 }, runValidators: true },
      )
      .lean()
      .exec();

    if (saved) {
      return;
    }

    // La sala no existe, venció, o la partida terminó antes de escribir.
    const current = await this.findHostRoom(hostId, roomId);

    if (!current) {
      throw new NotFoundException(ROOM_NOT_FOUND);
    }

    assertPlaying(current.game.status);
    throw new ServiceUnavailableException(failureMessage);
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

  private toGameEvent({
    songs = [],
    playback,
  }: {
    songs?: unknown[];
    playback?: Playback;
  }): PlaybackChangedEvent {
    return toPlaybackEvent(toPlayback(playback), songs.length);
  }

  // Las canciones se leen al iniciar y no al crear la sala: la playlist pudo
  // cambiar mientras se esperaba a los jugadores.
  private async getPlayableVideos(
    hostId: string,
    playlistId: string,
    size: GameSize,
  ): Promise<Video[]> {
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

    return videos;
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
