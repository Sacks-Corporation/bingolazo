import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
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
}

export const GameSchema = SchemaFactory.createForClass(Game);
