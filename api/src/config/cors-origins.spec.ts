import { describe, expect, it } from 'vitest';
import { DEFAULT_CORS_ORIGINS, parseCorsOrigins } from './cors-origins';

describe('parseCorsOrigins', () => {
  it('incluye los orígenes locales y el de GitHub Pages por defecto', () => {
    expect(DEFAULT_CORS_ORIGINS).toEqual([
      'http://localhost:5173',
      'http://localhost:5174',
      'https://sacks-corporation.github.io',
    ]);
  });

  it('devuelve los orígenes por defecto cuando no hay valor', () => {
    expect(parseCorsOrigins(undefined)).toEqual(DEFAULT_CORS_ORIGINS);
    expect(parseCorsOrigins('')).toEqual(DEFAULT_CORS_ORIGINS);
  });

  it('devuelve los orígenes por defecto cuando el valor solo tiene separadores', () => {
    expect(parseCorsOrigins(' , ,')).toEqual(DEFAULT_CORS_ORIGINS);
  });

  it('separa por comas y recorta espacios', () => {
    expect(
      parseCorsOrigins('https://a.example.com, https://b.example.com '),
    ).toEqual(['https://a.example.com', 'https://b.example.com']);
  });

  it('ignora entradas vacías', () => {
    expect(parseCorsOrigins('https://a.example.com,,')).toEqual([
      'https://a.example.com',
    ]);
  });
});
