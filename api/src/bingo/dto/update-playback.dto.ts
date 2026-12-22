import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  Max,
  Min,
} from 'class-validator';
import { DURATIONS } from '../game-settings';
import { PLAYBACK_PHASES, type PlaybackPhase } from '../schemas/game.schema';

// Lo máximo que YouTube admite en una playlist.
export const MAX_PLAYED = 5000;

/** Lo que dura el fragmento más largo; los intervalos son más cortos. */
export const MAX_ELAPSED = Math.max(...DURATIONS);

export class UpdatePlaybackDto {
  @IsInt()
  @Min(0)
  current!: number;

  @IsIn(PLAYBACK_PHASES)
  phase!: PlaybackPhase;

  @IsBoolean()
  isPaused!: boolean;

  // Con valor por defecto: una pestaña abierta con la web anterior no lo manda.
  @IsNumber()
  @Min(0)
  @Max(MAX_ELAPSED)
  elapsed: number = 0;

  @IsArray()
  @ArrayMaxSize(MAX_PLAYED)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  played!: number[];
}
