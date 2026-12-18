import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { toAuthUser, type AuthUser } from './auth-user';
import { GoogleAuthService } from './google-auth.service';

export interface AuthResult {
  token: string;
  user: AuthUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly googleAuth: GoogleAuthService,
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  /** Sirve para registrarse y para ingresar: crea al usuario si no existe. */
  async loginWithGoogle(code: string): Promise<AuthResult> {
    const profile = await this.googleAuth.getProfile(code);
    const user = await this.users.upsertFromGoogle(profile);
    const token = await this.jwt.signAsync({ sub: user._id.toString() });

    return { token, user: toAuthUser(user) };
  }
}
