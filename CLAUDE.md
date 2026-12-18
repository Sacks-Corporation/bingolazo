# Bingolazo

Monorepo con npm workspaces, todo en TypeScript:

- `api/` (`@bingolazo/api`): backend en NestJS.
- `web/` (`@bingolazo/web`): cliente React + Vite del anfitrión (vista TV).
- `app/` (`@bingolazo/app`): cliente React + Vite del jugador (celular).

## Comandos

Se ejecutan siempre desde la raíz:

- `npm run dev:api`, `npm run dev:web`, `npm run dev:app`: desarrollo, cada uno en su terminal.
- `npm run build`: compila los tres workspaces; en `web` y `app` también chequea tipos.
- `npm run lint` y `npm run format:check`: ESLint y Prettier. `npm run format` corrige el formato.
- `npm run typecheck`: chequea los tipos de la API, tests incluidos (`build` no los compila).
- `npm test`: corre los tests unitarios de la API (Vitest), el único workspace que los lleva. Los e2e se corren con `npm run test:e2e --workspace @bingolazo/api`.

Para agregar una dependencia a un workspace: `npm install <paquete> --workspace @bingolazo/<workspace>`.

## Reglas

Las convenciones de cada área están en `.claude/rules/`:

- `api.md`: controllers, rutas de los endpoints y tests.
- `mongoose.md`: base de datos MongoDB con Mongoose, solo para `api/`.
- `frontend.md`: estructura de carpetas y componentes de `app/` y `web/`.
- `app.md`: solo para `app/`, que es exclusiva para celular.
- `design.md`: enlace al diseño y cómo leerlo.
