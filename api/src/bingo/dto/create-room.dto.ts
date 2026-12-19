import { IsIn, IsInt, IsNotEmpty, IsString, Max, Min } from 'class-validator';
import {
  DURATIONS,
  MAX_INTERVAL,
  MIN_INTERVAL,
  SIZES,
  type GameDuration,
  type GameSize,
} from '../game-settings';

export class CreateRoomDto {
  @IsString()
  @IsNotEmpty()
  playlistId!: string;

  @IsInt()
  @Min(MIN_INTERVAL)
  @Max(MAX_INTERVAL)
  interval!: number;

  @IsIn(DURATIONS)
  duration!: GameDuration;

  @IsIn(SIZES)
  size!: GameSize;
}
