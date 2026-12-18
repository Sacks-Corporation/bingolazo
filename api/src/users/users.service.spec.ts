import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { User } from './schemas/user.schema';
import { UsersService } from './users.service';

const record = {
  _id: new Types.ObjectId(),
  googleId: 'google-sub-1',
  email: 'ana@example.test',
  name: 'Ana',
};

function query(result: unknown) {
  const exec = vi.fn().mockResolvedValue(result);
  return { lean: vi.fn().mockReturnValue({ exec }), exec };
}

function rejectedQuery(error: unknown) {
  const exec = vi.fn().mockRejectedValue(error);
  return { lean: vi.fn().mockReturnValue({ exec }) };
}

describe('UsersService', () => {
  let service: UsersService;
  const model = { findOneAndUpdate: vi.fn(), findById: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getModelToken(User.name), useValue: model },
      ],
    }).compile();

    service = moduleRef.get(UsersService);
  });

  describe('upsertFromGoogle', () => {
    it('hace un upsert atómico por googleId', async () => {
      model.findOneAndUpdate.mockReturnValue(query(record));

      const result = await service.upsertFromGoogle({
        googleId: 'google-sub-1',
        email: 'ana@example.test',
        name: 'Ana',
        picture: 'https://example.test/ana.png',
      });

      expect(result).toBe(record);
      expect(model.findOneAndUpdate).toHaveBeenCalledWith(
        { googleId: 'google-sub-1' },
        {
          $set: {
            email: 'ana@example.test',
            name: 'Ana',
            picture: 'https://example.test/ana.png',
          },
        },
        expect.objectContaining({ upsert: true, returnDocument: 'after' }),
      );
    });

    it('quita la foto guardada si Google ya no la informa', async () => {
      model.findOneAndUpdate.mockReturnValue(query(record));

      await service.upsertFromGoogle({
        googleId: 'google-sub-1',
        email: 'ana@example.test',
        name: 'Ana',
      });

      expect(model.findOneAndUpdate.mock.calls[0][1]).toEqual({
        $set: { email: 'ana@example.test', name: 'Ana' },
        $unset: { picture: '' },
      });
    });

    it('reintenta una vez ante un duplicado E11000', async () => {
      model.findOneAndUpdate
        .mockReturnValueOnce(rejectedQuery({ code: 11000 }))
        .mockReturnValueOnce(query(record));

      const result = await service.upsertFromGoogle({
        googleId: 'google-sub-1',
        email: 'ana@example.test',
        name: 'Ana',
      });

      expect(result).toBe(record);
      expect(model.findOneAndUpdate).toHaveBeenCalledTimes(2);
    });

    it('no reintenta más de una vez', async () => {
      model.findOneAndUpdate.mockReturnValue(rejectedQuery({ code: 11000 }));

      await expect(
        service.upsertFromGoogle({
          googleId: 'google-sub-1',
          email: 'ana@example.test',
          name: 'Ana',
        }),
      ).rejects.toEqual({ code: 11000 });
      expect(model.findOneAndUpdate).toHaveBeenCalledTimes(2);
    });

    it('no reintenta ante otros errores', async () => {
      const error = new Error('falla de red');
      model.findOneAndUpdate.mockReturnValue(rejectedQuery(error));

      await expect(
        service.upsertFromGoogle({
          googleId: 'google-sub-1',
          email: 'ana@example.test',
          name: 'Ana',
        }),
      ).rejects.toBe(error);
      expect(model.findOneAndUpdate).toHaveBeenCalledTimes(1);
    });
  });

  describe('findById', () => {
    it('devuelve el usuario con lean()', async () => {
      const found = query(record);
      model.findById.mockReturnValue(found);

      await expect(service.findById(record._id.toString())).resolves.toBe(
        record,
      );
      expect(found.lean).toHaveBeenCalled();
    });

    it('devuelve null si no existe', async () => {
      model.findById.mockReturnValue(query(null));

      await expect(
        service.findById(new Types.ObjectId().toString()),
      ).resolves.toBeNull();
    });

    it.each(['', 'abc', '123', 'zzzzzzzzzzzzzzzzzzzzzzzz', '123456789012'])(
      'devuelve null sin consultar si el id "%s" no es un ObjectId',
      async (id) => {
        await expect(service.findById(id)).resolves.toBeNull();
        expect(model.findById).not.toHaveBeenCalled();
      },
    );
  });
});
