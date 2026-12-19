import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class User {
  // El `sub` de Google: identifica a la persona aunque cambie su email.
  @Prop({ required: true, unique: true })
  googleId!: string;

  // No es único: el usuario se identifica por googleId.
  @Prop({ required: true })
  email!: string;

  @Prop({ required: true })
  name!: string;

  @Prop()
  picture?: string;

  // Cifrado. `select: false`: solo sale de la base si se lo pide explícitamente.
  @Prop({ select: false })
  youtubeRefreshToken?: string;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
