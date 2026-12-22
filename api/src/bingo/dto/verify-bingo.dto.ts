import { IsMongoId } from 'class-validator';

export class VerifyBingoDto {
  /** El jugador que cantó bingo. */
  @IsMongoId()
  playerId!: string;
}
