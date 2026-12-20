import { Module } from '@nestjs/common';
import { BingoModule } from '../bingo/bingo.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleAuthService } from './google-auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PlayerGuard } from './guards/player.guard';
import { SessionModule } from './session.module';

@Module({
  imports: [SessionModule, BingoModule],
  controllers: [AuthController],
  providers: [AuthService, GoogleAuthService, JwtAuthGuard, PlayerGuard],
})
export class AuthModule {}
