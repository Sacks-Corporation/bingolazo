import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { TokenCipherService } from './token-cipher.service';

async function createCipher(tokenKey: string): Promise<TokenCipherService> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      TokenCipherService,
      { provide: ConfigService, useValue: { get: () => ({ tokenKey }) } },
    ],
  }).compile();

  return moduleRef.get(TokenCipherService);
}

describe('TokenCipherService', () => {
  let cipher: TokenCipherService;

  beforeEach(async () => {
    cipher = await createCipher('a'.repeat(64));
  });

  it('recupera el valor original', () => {
    expect(cipher.decrypt(cipher.encrypt('fake-refresh-ñ'))).toBe(
      'fake-refresh-ñ',
    );
  });

  it('no deja el valor a la vista y cifra distinto cada vez', () => {
    const first = cipher.encrypt('fake-refresh');

    expect(Buffer.from(first, 'base64').toString()).not.toContain(
      'fake-refresh',
    );
    expect(cipher.encrypt('fake-refresh')).not.toBe(first);
  });

  it('falla si el valor se cifró con otra clave', async () => {
    const other = await createCipher('b'.repeat(64));

    expect(() => cipher.decrypt(other.encrypt('fake-refresh'))).toThrow();
  });

  it('falla si el valor fue alterado o está incompleto', () => {
    const data = Buffer.from(cipher.encrypt('fake-refresh'), 'base64');
    data[data.length - 1] ^= 1;

    expect(() => cipher.decrypt(data.toString('base64'))).toThrow();
    expect(() => cipher.decrypt('abc')).toThrow();
  });
});
