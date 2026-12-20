import type { JwtService } from '@nestjs/jwt';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UsersService } from '../users/users.service';
import { findUserByToken } from './user-from-token';

const record = {
  _id: new Types.ObjectId(),
  googleId: 'google-sub-1',
  email: 'ana@example.test',
  name: 'Ana',
};

describe('findUserByToken', () => {
  const jwt = { verifyAsync: vi.fn() };
  const users = { findById: vi.fn() };
  const find = (token: string) =>
    findUserByToken(
      token,
      jwt as unknown as JwtService,
      users as unknown as UsersService,
    );

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('devuelve al usuario dueño del token', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: record._id.toString() });
    users.findById.mockResolvedValue(record);

    await expect(find('fake-jwt')).resolves.toBe(record);
    expect(jwt.verifyAsync).toHaveBeenCalledWith('fake-jwt', {
      algorithms: ['HS256'],
    });
    expect(users.findById).toHaveBeenCalledWith(record._id.toString());
  });

  it('devuelve null si el token es inválido o venció', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));

    await expect(find('fake-jwt')).resolves.toBeNull();
    expect(users.findById).not.toHaveBeenCalled();
  });

  it.each([[{}], [{ sub: 5 }]])(
    'devuelve null si el payload es %j',
    async (payload) => {
      jwt.verifyAsync.mockResolvedValue(payload);

      await expect(find('fake-jwt')).resolves.toBeNull();
      expect(users.findById).not.toHaveBeenCalled();
    },
  );

  it('devuelve null si el usuario ya no existe', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: record._id.toString() });
    users.findById.mockResolvedValue(null);

    await expect(find('fake-jwt')).resolves.toBeNull();
  });

  it('propaga el error de la base', async () => {
    const error = new Error('base caída');
    jwt.verifyAsync.mockResolvedValue({ sub: record._id.toString() });
    users.findById.mockRejectedValue(error);

    await expect(find('fake-jwt')).rejects.toBe(error);
  });
});
