import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import { User } from './schemas/user.schema';
import { TokenCipherService } from './token-cipher.service';

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  picture?: string;
}

/**
 * Qué hacer con el acceso a YouTube guardado: un texto es un refresh token
 * nuevo, `null` indica que la persona no dio el permiso (se borra el guardado)
 * y `undefined`, que Google no mandó uno nuevo (se conserva el guardado).
 */
export type YoutubeRefreshToken = string | null | undefined;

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
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly cipher: TokenCipherService,
  ) {}

  /**
   * Crea o actualiza al usuario a partir de su perfil de Google, de forma
   * atómica. Dos pedidos simultáneos de una persona nueva pueden chocar con el
   * índice único de googleId (E11000): se reintenta una vez, y esa segunda
   * vez el documento ya existe.
   */
  async upsertFromGoogle(
    profile: GoogleProfile,
    youtubeRefreshToken?: YoutubeRefreshToken,
  ): Promise<UserRecord> {
    try {
      return await this.upsert(profile, youtubeRefreshToken);
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }

      return this.upsert(profile, youtubeRefreshToken);
    }
  }

  /** Devuelve null si el id no es un ObjectId válido o el usuario no existe. */
  async findById(id: string): Promise<UserRecord | null> {
    if (!OBJECT_ID_PATTERN.test(id)) {
      return null;
    }

    return this.userModel.findById(id).lean<UserRecord>().exec();
  }

  /** Devuelve null si el usuario no conectó YouTube o hay que reconectarlo. */
  async getYoutubeRefreshToken(id: string): Promise<string | null> {
    const user = await this.userModel
      .findById(id)
      .select('+youtubeRefreshToken')
      .lean<UserRecord>()
      .exec();

    if (!user?.youtubeRefreshToken) {
      return null;
    }

    try {
      return this.cipher.decrypt(user.youtubeRefreshToken);
    } catch {
      // Pasa si cambió GOOGLE_TOKEN_KEY: se resuelve ingresando de nuevo.
      this.logger.warn('No se pudo descifrar un refresh token de YouTube.');

      return null;
    }
  }

  private async upsert(
    profile: GoogleProfile,
    youtubeRefreshToken: YoutubeRefreshToken,
  ): Promise<UserRecord> {
    const { googleId, email, name, picture } = profile;
    const set: Partial<User> = { email, name };
    const unset: Partial<Record<keyof User, ''>> = {};

    if (picture === undefined) {
      unset.picture = '';
    } else {
      set.picture = picture;
    }

    if (youtubeRefreshToken === null) {
      unset.youtubeRefreshToken = '';
    } else if (youtubeRefreshToken !== undefined) {
      set.youtubeRefreshToken = this.cipher.encrypt(youtubeRefreshToken);
    }

    const user = await this.userModel
      .findOneAndUpdate(
        { googleId },
        {
          $set: set,
          ...(Object.keys(unset).length > 0 && { $unset: unset }),
        },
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
