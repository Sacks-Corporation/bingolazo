import { Matches, MaxLength } from 'class-validator';

export class PlaylistParamsDto {
  @Matches(/^[\w-]+$/)
  @MaxLength(100)
  id!: string;
}
