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
- `npm test`: corre los tests de la API, el único workspace que los lleva. Todavía no hay ninguno configurado.

Para agregar una dependencia a un workspace: `npm install <paquete> --workspace @bingolazo/<workspace>`.

## Reglas

Las convenciones de cada área están en `.claude/rules/`:

- `api.md`: controllers, rutas de los endpoints y tests.
- `frontend.md`: estructura de carpetas y componentes de `app/` y `web/`.
- `app.md`: solo para `app/`, que es exclusiva para celular.
- `design.md`: enlace al diseño y cómo leerlo.
