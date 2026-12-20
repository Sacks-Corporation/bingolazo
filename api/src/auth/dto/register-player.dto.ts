import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import {
  CARD_TYPES,
  MAX_PLAYER_NAME_LENGTH,
  type CardType,
} from '../../bingo/schemas/player.schema';

export class RegisterPlayerDto {
  // Los códigos se guardan en mayúsculas, pero se pueden escribir a mano.
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @IsNotEmpty()
  code!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_PLAYER_NAME_LENGTH)
  name!: string;

  @IsIn(CARD_TYPES)
  cardType!: CardType;
}
