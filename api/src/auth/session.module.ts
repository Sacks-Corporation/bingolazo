import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { AppConfig } from '../config/configuration';
import { UsersModule } from '../users/users.module';
import { JWT_ALGORITHM, JWT_EXPIRES_IN } from './auth.constants';

/**
 * Lo que necesita JwtAuthGuard para usarse en otros módulos. Está separado de
 * AuthModule, que importa BingoModule, para que no se importen entre sí.
 */
@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) => ({
        secret: config.get('jwt', { infer: true }).secret,
        signOptions: { algorithm: JWT_ALGORITHM, expiresIn: JWT_EXPIRES_IN },
      }),
    }),
  ],
  exports: [JwtModule, UsersModule],
})
export class SessionModule {}
