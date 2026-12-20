import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';
import { User } from '../../users/schemas/user.schema';
import { Game, GameSchema } from './game.schema';
import { Player, PlayerSchema } from './player.schema';

export const ROOM_TTL_SECONDS = 24 * 60 * 60;

/** Lo que sobrevive a una revancha va en la sala; lo que se reinicia, en `game`. */
@Schema({ timestamps: true })
export class Room {
  // Lo que escriben los jugadores para entrar.
  @Prop({ required: true, unique: true })
  code!: string;

  @Prop({ type: Types.ObjectId, ref: User.name, required: true })
  hostId!: Types.ObjectId;

  @Prop({ type: GameSchema, required: true })
  game!: Game;

  @Prop({ type: [PlayerSchema], default: [] })
  players!: Player[];
}

export type RoomDocument = HydratedDocument<Room>;
export const RoomSchema = SchemaFactory.createForClass(Room);

// MongoDB borra sola cada sala a las 24 horas, y así libera su código.
RoomSchema.index({ createdAt: 1 }, { expireAfterSeconds: ROOM_TTL_SECONDS });
