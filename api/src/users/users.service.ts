import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { User } from './schemas/user.schema';

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  picture?: string;
}

/** Usuario tal como lo devuelven las lecturas con `.lean()`. */
export type UserRecord = User & { _id: Types.ObjectId };

const OBJECT_ID_PATTERN = /^[0-9a-f]{24}$/i;
const DUPLICATE_KEY_ERROR = 11000;

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === DUPLICATE_KEY_ERROR
  );
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  /**
   * Crea o actualiza al usuario a partir de su perfil de Google, de forma
   * atómica. Dos pedidos simultáneos de una persona nueva pueden chocar con el
   * índice único de googleId (E11000): se reintenta una vez, y esa segunda
   * vez el documento ya existe.
   */
  async upsertFromGoogle(profile: GoogleProfile): Promise<UserRecord> {
    try {
      return await this.upsert(profile);
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }

      return this.upsert(profile);
    }
  }

  /** Devuelve null si el id no es un ObjectId válido o el usuario no existe. */
  async findById(id: string): Promise<UserRecord | null> {
    if (!OBJECT_ID_PATTERN.test(id)) {
      return null;
    }

    return this.userModel.findById(id).lean<UserRecord>().exec();
  }

  private async upsert(profile: GoogleProfile): Promise<UserRecord> {
    const { googleId, email, name, picture } = profile;

    const user = await this.userModel
      .findOneAndUpdate(
        { googleId },
        picture === undefined
          ? { $set: { email, name }, $unset: { picture: '' } }
          : { $set: { email, name, picture } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      )
      .lean<UserRecord>()
      .exec();

    if (!user) {
      throw new Error('No se pudo guardar el usuario.');
    }

    return user;
  }
}
