import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  Min,
} from 'class-validator';
import { PLAYBACK_PHASES, type PlaybackPhase } from '../schemas/game.schema';

// Lo máximo que YouTube admite en una playlist.
export const MAX_PLAYED = 5000;

export class UpdatePlaybackDto {
  @IsInt()
  @Min(0)
  current!: number;

  @IsIn(PLAYBACK_PHASES)
  phase!: PlaybackPhase;

  @IsBoolean()
  isPaused!: boolean;

  @IsArray()
  @ArrayMaxSize(MAX_PLAYED)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  played!: number[];
}
