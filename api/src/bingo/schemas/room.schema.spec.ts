import { Types, model } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Room, ROOM_TTL_SECONDS, RoomSchema } from './room.schema';

const RoomModel = model(Room.name, RoomSchema);

const room = {
  code: 'NIEVE',
  hostId: new Types.ObjectId(),
  game: {
    status: 'waiting',
    playlistId: 'PL1',
    playlistTitle: 'Navidad',
    videoCount: 41,
    interval: 5,
    duration: 45,
    size: 4,
  },
};

describe('RoomSchema', () => {
  it('acepta una sala válida, sin _id propio para la partida', async () => {
    const document = new RoomModel(room);

    await expect(document.validate()).resolves.toBeUndefined();
    expect(document.toObject().game).toEqual(room.game);
  });

  it.each([
    ['status', 'otro'],
    ['interval', 2],
    ['interval', 16],
    ['duration', 50],
    ['size', 6],
    ['playlistId', undefined],
    ['playlistTitle', undefined],
    ['videoCount', undefined],
    ['videoCount', 0],
  ])('rechaza game.%s = %j', async (field, value) => {
    const document = new RoomModel({
      ...room,
      game: { ...room.game, [field]: value },
    });

    await expect(document.validate()).rejects.toHaveProperty([
      'errors',
      `game.${field}`,
    ]);
  });

  it.each(['code', 'hostId', 'game'])('exige %s', async (field) => {
    const document = new RoomModel({ ...room, [field]: undefined });

    await expect(document.validate()).rejects.toHaveProperty(['errors', field]);
  });

  it('empieza sin jugadores y les da un _id al agregarlos', async () => {
    expect(new RoomModel(room).players).toHaveLength(0);

    const document = new RoomModel({
      ...room,
      players: [{ name: 'Tomi', cardType: 'digital' }],
    });

    await expect(document.validate()).resolves.toBeUndefined();
    expect(document.players[0]._id).toBeInstanceOf(Types.ObjectId);
  });

  it.each([
    ['name', undefined],
    ['name', 'a'.repeat(21)],
    ['cardType', undefined],
    ['cardType', 'otro'],
  ])('rechaza un jugador con %s = %j', async (field, value) => {
    const document = new RoomModel({
      ...room,
      players: [{ name: 'Tomi', cardType: 'digital', [field]: value }],
    });

    await expect(document.validate()).rejects.toHaveProperty([
      'errors',
      `players.0.${field}`,
    ]);
  });

  it('guarda las canciones y los cartones de la partida iniciada', async () => {
    const playerId = new Types.ObjectId();
    const game = {
      ...room.game,
      status: 'playing',
      songs: [{ videoId: 'v1', title: 'Jingle Bells', start: 40 }],
      cards: [{ playerId, songs: [0] }],
      playback: {
        current: 0,
        phase: 'playing',
        isPaused: false,
        elapsed: 0,
        played: [],
      },
    };
    const document = new RoomModel({ ...room, game });

    await expect(document.validate()).resolves.toBeUndefined();
    expect(document.toObject().game).toEqual(game);
  });

  it.each([
    ['songs.0.videoId', { songs: [{ title: 'Jingle Bells', start: 0 }] }],
    ['songs.0.title', { songs: [{ videoId: 'v1', start: 0 }] }],
    ['songs.0.start', { songs: [{ videoId: 'v1', title: 'Jingle Bells' }] }],
    ['cards.0.playerId', { cards: [{ songs: [0] }] }],
  ])('rechaza game.%s faltante', async (path, overrides) => {
    const document = new RoomModel({
      ...room,
      game: { ...room.game, ...overrides },
    });

    await expect(document.validate()).rejects.toHaveProperty([
      'errors',
      `game.${path}`,
    ]);
  });

  it('no le pone un avance a una partida que no empezó', () => {
    expect(new RoomModel(room).toObject().game).not.toHaveProperty('playback');
  });

  it.each([
    ['current', -1],
    ['current', undefined],
    ['phase', 'otra'],
    ['isPaused', undefined],
    ['elapsed', undefined],
    ['elapsed', -1],
  ])('rechaza game.playback.%s = %j', async (field, value) => {
    const playback = {
      current: 0,
      phase: 'playing',
      isPaused: false,
      elapsed: 0,
      played: [],
      [field]: value,
    };
    const document = new RoomModel({
      ...room,
      game: { ...room.game, playback },
    });

    await expect(document.validate()).rejects.toHaveProperty([
      'errors',
      `game.playback.${field}`,
    ]);
  });

  it('rechaza un comienzo de canción negativo', async () => {
    const document = new RoomModel({
      ...room,
      game: {
        ...room.game,
        songs: [{ videoId: 'v1', title: 'Jingle Bells', start: -1 }],
      },
    });

    await expect(document.validate()).rejects.toHaveProperty([
      'errors',
      'game.songs.0.start',
    ]);
  });

  it('declara el código único y el borrado automático', () => {
    const indexes = RoomSchema.indexes();

    expect(indexes).toContainEqual([
      { code: 1 },
      expect.objectContaining({ unique: true }),
    ]);
    expect(indexes).toContainEqual([
      { createdAt: 1 },
      expect.objectContaining({ expireAfterSeconds: ROOM_TTL_SECONDS }),
    ]);
  });
});
