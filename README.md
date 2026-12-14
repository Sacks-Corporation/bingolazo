# Bingolazo

Monorepo de Bingolazo:

- `api/`: backend en NestJS.
- `web/`: cliente React del anfitrión (vista TV).
- `app/`: cliente React del jugador (celular).

## Requisitos

- Node.js `24.22.1` (ver `.nvmrc`).
- npm `11` o superior.

## Instalación

Desde la raíz del repositorio, instala las dependencias de todos los workspaces:

```sh
npm install
```

## Desarrollo local

Inicia cada parte desde la raíz en una terminal independiente:

```sh
npm run dev:api
npm run dev:web
npm run dev:app
```

El API queda disponible en `http://localhost:3000`; Vite muestra en la terminal la URL de cada cliente. Los clientes son esqueletos vacíos: todavía no incluyen pantallas del juego.

## Otros comandos

```sh
npm run build
npm run lint
npm test
npm run format:check
```
