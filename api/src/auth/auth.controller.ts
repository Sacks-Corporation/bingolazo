import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { toAuthUser, type AuthUser } from './auth-user';
import {
  AuthService,
  type AuthResult,
  type PlayerAuthResult,
} from './auth.service';
import { GoogleLoginDto } from './dto/google-login.dto';
import { RegisterPlayerDto } from './dto/register-player.dto';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from './guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('google')
  @HttpCode(200)
  google(@Body() dto: GoogleLoginDto): Promise<AuthResult> {
    return this.auth.loginWithGoogle(dto.code);
  }

  // Público: es el que entrega el token que pide PlayerGuard.
  @Post('app/register')
  registerPlayer(@Body() dto: RegisterPlayerDto): Promise<PlayerAuthResult> {
    return this.auth.registerPlayer(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() request: AuthenticatedRequest): AuthUser {
    return toAuthUser(request.user);
  }
}
