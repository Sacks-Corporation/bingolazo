import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import {
  DURATIONS,
  MAX_INTERVAL,
  MIN_INTERVAL,
  SIZES,
  type GameDuration,
  type GameSize,
} from '../game-settings';

export const GAME_STATUSES = ['waiting', 'playing', 'finished'] as const;
export type GameStatus = (typeof GAME_STATUSES)[number];

export const PLAYBACK_PHASES = ['playing', 'interval', 'finished'] as const;
export type PlaybackPhase = (typeof PLAYBACK_PHASES)[number];

/** Una canción de la playlist que puede salir en la partida. */
@Schema({ _id: false })
export class Song {
  @Prop({ required: true })
  videoId!: string;

  @Prop({ required: true })
  title!: string;

  // Segundo del video en el que arranca el fragmento.
  @Prop({ required: true, min: 0 })
  start!: number;
}

export const SongSchema = SchemaFactory.createForClass(Song);

/** El cartón de un jugador. Su número es su posición en `game.cards` + 1. */
@Schema({ _id: false })
export class Card {
  @Prop({ type: Types.ObjectId, required: true })
  playerId!: Types.ObjectId;

  // Posiciones en `game.songs`, en el orden en que se ven en el cartón.
  @Prop({ type: [Number], required: true })
  songs!: number[];
}

export const CardSchema = SchemaFactory.createForClass(Card);

/** Por dónde va la partida. Lo informa la web del anfitrión. */
@Schema({ _id: false })
export class Playback {
  // Posición en `game.songs` de la canción actual.
  @Prop({ required: true, min: 0 })
  current!: number;

  @Prop({ type: String, required: true, enum: PLAYBACK_PHASES })
  phase!: PlaybackPhase;

  @Prop({ required: true })
  isPaused!: boolean;

  // Segundos que van del fragmento o del intervalo, según `phase`.
  @Prop({ required: true, min: 0 })
  elapsed!: number;

  // Posiciones de las canciones ya reveladas, en el orden en que se revelaron.
  @Prop({ type: [Number], required: true })
  played!: number[];
}

export const PlaybackSchema = SchemaFactory.createForClass(Playback);

/**
 * La partida en curso de una sala. No tiene colección propia: se guarda dentro
 * de la sala, y una partida nueva reemplaza a la anterior.
 */
@Schema({ _id: false })
export class Game {
  @Prop({ type: String, required: true, enum: GAME_STATUSES })
  status!: GameStatus;

  @Prop({ required: true })
  playlistId!: string;

  // Copia de los datos de la playlist al crear la partida: así se pueden
  // mostrar sin volver a consultar YouTube.
  @Prop({ required: true })
  playlistTitle!: string;

  @Prop({ required: true, min: 1 })
  videoCount!: number;

  @Prop({ required: true, min: MIN_INTERVAL, max: MAX_INTERVAL })
  interval!: number;

  @Prop({ type: Number, required: true, enum: DURATIONS })
  duration!: GameDuration;

  @Prop({ type: Number, required: true, enum: SIZES })
  size!: GameSize;

  // Se completan al iniciar la partida, con las canciones disponibles de la
  // playlist en ese momento. `default: undefined` evita que una partida en
  // espera se guarde con listas vacías.
  @Prop({ type: [SongSchema], default: undefined })
  songs?: Song[];

  @Prop({ type: [CardSchema], default: undefined })
  cards?: Card[];

  @Prop({ type: PlaybackSchema })
  playback?: Playback;

  // Los jugadores que ya ganaron, en orden de llegada. Va en la partida y no en
  // la sala porque se reinicia con cada una.
  @Prop({ type: [Types.ObjectId], default: undefined })
  winners?: Types.ObjectId[];

  // Los jugadores que cantaron bingo y el anfitrión todavía no resolvió, en
  // orden de llegada.
  @Prop({ type: [Types.ObjectId], default: undefined })
  calls?: Types.ObjectId[];

  // El primero con un cartón válido desde que se detuvo la música: si otros
  // también completaron, se destaca a este. Se borra al reanudar.
  @Prop({ type: Types.ObjectId })
  roundWinner?: Types.ObjectId;
}

export const GameSchema = SchemaFactory.createForClass(Game);
