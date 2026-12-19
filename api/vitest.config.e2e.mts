import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    // Valores falsos: ConfigModule valida las variables al importar AppModule,
    // así que tienen que existir antes de cargar los tests. Tienen prioridad
    // sobre api/.env, por lo que nunca se usan las credenciales reales.
    env: {
      MONGODB_HOST: 'cluster.example.test',
      MONGODB_DB_NAME: 'fake-db',
      MONGODB_USERNAME: 'fake-user',
      MONGODB_PASSWORD: 'fake-pass',
      GOOGLE_CLIENT_ID: 'fake-client-id.apps.googleusercontent.com',
      GOOGLE_CLIENT_SECRET: 'fake-client-secret',
      GOOGLE_TOKEN_KEY: 'a'.repeat(64),
      JWT_SECRET: 'fake-jwt-secret-0123456789-abcdefghij',
    },
  },
});
