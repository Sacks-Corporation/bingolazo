import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UsersService } from '../../users/users.service';
import { JwtAuthGuard } from './jwt-auth.guard';

const record = {
  _id: new Types.ObjectId(),
  googleId: 'google-sub-1',
  email: 'ana@example.test',
  name: 'Ana',
};

function contextFor(request: object): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  const jwt = { verifyAsync: vi.fn() };
  const users = { findById: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        JwtAuthGuard,
        { provide: JwtService, useValue: jwt },
        { provide: UsersService, useValue: users },
      ],
    }).compile();

    guard = moduleRef.get(JwtAuthGuard);
  });

  it('deja pasar un token válido y adjunta el usuario a la request', async () => {
    const request: Record<string, unknown> = {
      headers: { authorization: 'Bearer fake-jwt' },
    };
    jwt.verifyAsync.mockResolvedValue({ sub: record._id.toString() });
    users.findById.mockResolvedValue(record);

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(jwt.verifyAsync).toHaveBeenCalledWith('fake-jwt', {
      algorithms: ['HS256'],
    });
    expect(users.findById).toHaveBeenCalledWith(record._id.toString());
    expect(request.user).toBe(record);
  });

  it.each([
    ['sin Authorization', {}],
    ['con otro esquema', { authorization: 'Basic abc' }],
    ['sin token', { authorization: 'Bearer' }],
  ])('responde 401 %s', async (_name, headers) => {
    await expect(
      guard.canActivate(contextFor({ headers })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it('responde 401 si el token es inválido o venció', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));

    await expect(
      guard.canActivate(
        contextFor({ headers: { authorization: 'Bearer fake-jwt' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(users.findById).not.toHaveBeenCalled();
  });

  it('responde 401 si el token no trae sub', async () => {
    jwt.verifyAsync.mockResolvedValue({});

    await expect(
      guard.canActivate(
        contextFor({ headers: { authorization: 'Bearer fake-jwt' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(users.findById).not.toHaveBeenCalled();
  });

  it('responde 401 si el usuario ya no existe', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: record._id.toString() });
    users.findById.mockResolvedValue(null);

    await expect(
      guard.canActivate(
        contextFor({ headers: { authorization: 'Bearer fake-jwt' } }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
