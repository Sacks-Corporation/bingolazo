import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PlayerGuard } from '../auth/guards/player.guard';
import { BingoController } from './bingo.controller';
import { BingoGateway } from './bingo.gateway';
import { BingoService } from './bingo.service';

describe('BingoController', () => {
  let controller: BingoController;
  const bingo = {
    createRoom: vi.fn(),
    getRoom: vi.fn(),
    getPlayers: vi.fn(),
    startGame: vi.fn(),
    getCard: vi.fn(),
    getGameSongs: vi.fn(),
    savePlayback: vi.fn(),
    verifyBingo: vi.fn(),
    saveWinner: vi.fn(),
    getPendingBingos: vi.fn(),
    dismissBingo: vi.fn(),
  };
  const gateway = {
    notifyGameStarted: vi.fn(),
    notifyPlaybackChanged: vi.fn(),
  };
  const playbackEvent = {
    song: 1,
    total: 9,
    phase: 'playing',
    isPaused: false,
  };
  const authenticated = (id: Types.ObjectId) => ({
    headers: {},
    user: {
      _id: id,
      googleId: 'google-sub-1',
      email: 'ana@example.test',
      name: 'Ana',
    },
  });

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [BingoController],
      providers: [
        { provide: BingoService, useValue: bingo },
        { provide: BingoGateway, useValue: gateway },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PlayerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(BingoController);
  });

  it('crea la sala a nombre del usuario de la sesión', async () => {
    const id = new Types.ObjectId();
    const dto = {
      playlistId: 'PL1',
      interval: 5,
      duration: 45,
      size: 4,
    } as const;
    const room = { id: 'room-1', code: 'NIEVE' };
    bingo.createRoom.mockResolvedValue(room);

    await expect(
      controller.createRoom(
        {
          headers: {},
          user: {
            _id: id,
            googleId: 'google-sub-1',
            email: 'ana@example.test',
            name: 'Ana',
          },
        },
        dto,
      ),
    ).resolves.toBe(room);
    expect(bingo.createRoom).toHaveBeenCalledWith(id.toString(), dto);
  });

  it('busca la sala entre las del usuario de la sesión', async () => {
    const id = new Types.ObjectId();
    const room = { code: 'NIEVE' };
    bingo.getRoom.mockResolvedValue(room);

    await expect(
      controller.getRoom(
        {
          headers: {},
          user: {
            _id: id,
            googleId: 'google-sub-1',
            email: 'ana@example.test',
            name: 'Ana',
          },
        },
        'room-1',
      ),
    ).resolves.toBe(room);
    expect(bingo.getRoom).toHaveBeenCalledWith(id.toString(), 'room-1');
  });

  it('lista los jugadores de una sala del usuario de la sesión', async () => {
    const id = new Types.ObjectId();
    const players = [{ id: 'player-1', name: 'Tomi', cardType: 'digital' }];
    bingo.getPlayers.mockResolvedValue(players);

    await expect(
      controller.getPlayers(
        {
          headers: {},
          user: {
            _id: id,
            googleId: 'google-sub-1',
            email: 'ana@example.test',
            name: 'Ana',
          },
        },
        'room-1',
      ),
    ).resolves.toBe(players);
    expect(bingo.getPlayers).toHaveBeenCalledWith(id.toString(), 'room-1');
  });

  it('inicia la partida de una sala del usuario de la sesión y avisa a los jugadores', async () => {
    const id = new Types.ObjectId();
    bingo.startGame.mockResolvedValue(playbackEvent);

    await controller.startGame(
      {
        headers: {},
        user: {
          _id: id,
          googleId: 'google-sub-1',
          email: 'ana@example.test',
          name: 'Ana',
        },
      },
      'room-1',
    );
    expect(bingo.startGame).toHaveBeenCalledWith(id.toString(), 'room-1');
    expect(gateway.notifyGameStarted).toHaveBeenCalledWith('room-1');
    expect(gateway.notifyPlaybackChanged).toHaveBeenCalledWith(
      'room-1',
      playbackEvent,
    );
  });

  it('devuelve las canciones de una sala del usuario de la sesión', async () => {
    const id = new Types.ObjectId();
    const game = { songs: [] };
    bingo.getGameSongs.mockResolvedValue(game);

    await expect(
      controller.getGameSongs(authenticated(id), 'room-1'),
    ).resolves.toBe(game);
    expect(bingo.getGameSongs).toHaveBeenCalledWith(id.toString(), 'room-1');
  });

  it('guarda el avance y avisa a los jugadores', async () => {
    const id = new Types.ObjectId();
    const dto = {
      current: 0,
      phase: 'playing' as const,
      isPaused: false,
      elapsed: 0,
      played: [],
    };
    bingo.savePlayback.mockResolvedValue(playbackEvent);

    await controller.savePlayback(authenticated(id), 'room-1', dto);

    expect(bingo.savePlayback).toHaveBeenCalledWith(
      id.toString(),
      'room-1',
      dto,
    );
    expect(gateway.notifyPlaybackChanged).toHaveBeenCalledWith(
      'room-1',
      playbackEvent,
    );
  });

  it('verifica el bingo de un jugador en una sala del usuario de la sesión', async () => {
    const id = new Types.ObjectId();
    const verification = { isValid: true };
    bingo.verifyBingo.mockResolvedValue(verification);

    await expect(
      controller.verifyBingo(authenticated(id), 'room-1', {
        playerId: 'player-1',
      }),
    ).resolves.toBe(verification);
    expect(bingo.verifyBingo).toHaveBeenCalledWith(
      id.toString(),
      'room-1',
      'player-1',
    );
  });

  it('propaga el error si no se pudo verificar', async () => {
    const error = new Error('409');
    bingo.verifyBingo.mockRejectedValue(error);

    await expect(
      controller.verifyBingo(authenticated(new Types.ObjectId()), 'room-1', {
        playerId: 'player-1',
      }),
    ).rejects.toBe(error);
  });

  it('guarda un ganador en una sala del usuario de la sesión', async () => {
    const id = new Types.ObjectId();

    await controller.saveWinner(authenticated(id), 'room-1', {
      playerId: 'player-1',
    });

    expect(bingo.saveWinner).toHaveBeenCalledWith(
      id.toString(),
      'room-1',
      'player-1',
    );
  });

  it('propaga el error si no se pudo guardar el ganador', async () => {
    const error = new Error('409');
    bingo.saveWinner.mockRejectedValue(error);

    await expect(
      controller.saveWinner(authenticated(new Types.ObjectId()), 'room-1', {
        playerId: 'player-1',
      }),
    ).rejects.toBe(error);
  });

  it('devuelve los bingos pendientes de una sala del usuario de la sesión', async () => {
    const id = new Types.ObjectId();
    const pending = { players: [], winner: null, canResume: true };
    bingo.getPendingBingos.mockResolvedValue(pending);

    await expect(
      controller.getPendingBingos(authenticated(id), 'room-1'),
    ).resolves.toBe(pending);
    expect(bingo.getPendingBingos).toHaveBeenCalledWith(
      id.toString(),
      'room-1',
    );
  });

  it('descarta un bingo en una sala del usuario de la sesión', async () => {
    const id = new Types.ObjectId();

    await controller.dismissBingo(authenticated(id), 'room-1', 'player-1');

    expect(bingo.dismissBingo).toHaveBeenCalledWith(
      id.toString(),
      'room-1',
      'player-1',
    );
  });

  it('propaga el error si no se pudo descartar un bingo', async () => {
    const error = new Error('404');
    bingo.dismissBingo.mockRejectedValue(error);

    await expect(
      controller.dismissBingo(
        authenticated(new Types.ObjectId()),
        'room-1',
        'player-1',
      ),
    ).rejects.toBe(error);
  });

  it('no avisa a los jugadores si no se pudo guardar el avance', async () => {
    const error = new Error('409');
    bingo.savePlayback.mockRejectedValue(error);

    await expect(
      controller.savePlayback(authenticated(new Types.ObjectId()), 'room-1', {
        current: 0,
        phase: 'playing',
        isPaused: false,
        elapsed: 0,
        played: [],
      }),
    ).rejects.toBe(error);
    expect(gateway.notifyPlaybackChanged).not.toHaveBeenCalled();
  });

  it('no avisa a los jugadores si no se pudo iniciar', async () => {
    const error = new Error('409');
    bingo.startGame.mockRejectedValue(error);

    await expect(
      controller.startGame(
        {
          headers: {},
          user: {
            _id: new Types.ObjectId(),
            googleId: 'google-sub-1',
            email: 'ana@example.test',
            name: 'Ana',
          },
        },
        'room-1',
      ),
    ).rejects.toBe(error);
    expect(gateway.notifyGameStarted).not.toHaveBeenCalled();
  });

  it('devuelve el cartón del jugador del token', async () => {
    const player = {
      id: 'player-1',
      name: 'Tomi',
      cardType: 'digital',
      roomId: 'room-1',
      roomCode: 'NIEVE',
    } as const;
    const card = { number: 1, size: 3, songs: [] };
    bingo.getCard.mockResolvedValue(card);

    await expect(controller.getCard({ headers: {}, player })).resolves.toBe(
      card,
    );
    expect(bingo.getCard).toHaveBeenCalledWith(player);
  });
});
