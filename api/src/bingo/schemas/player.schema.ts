import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { Types } from 'mongoose';

// Los mismos que usa `web/` en src/types/bingo: si cambian, hay que cambiarlos
// en los dos.
export const CARD_TYPES = ['digital', 'physical'] as const;
export type CardType = (typeof CARD_TYPES)[number];

export const MAX_PLAYER_NAME_LENGTH = 20;

/**
 * Alguien que entró a una sala desde `app`. No es un usuario: vive dentro de la
 * sala y se borra con ella.
 */
@Schema()
export class Player {
  _id!: Types.ObjectId;

  @Prop({ required: true, maxlength: MAX_PLAYER_NAME_LENGTH })
  name!: string;

  @Prop({ type: String, required: true, enum: CARD_TYPES })
  cardType!: CardType;
}

export const PlayerSchema = SchemaFactory.createForClass(Player);
