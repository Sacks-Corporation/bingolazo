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

Puertos fijos (si están ocupados, el arranque falla):

| Workspace | URL                     |
| --------- | ----------------------- |
| `api/`    | `http://localhost:3000` |
| `web/`    | `http://localhost:5173` |
| `app/`    | `http://localhost:5174` |

Los clientes tienen solo una página provisoria y una de "no encontrada": todavía no incluyen pantallas del juego. `app/` está pensada para celular y desde una PC muestra un aviso.

## Publicación

El deploy todavía no está hecho (GitHub Actions y Render quedan para otras tareas). Las URLs previstas son:

- web: `https://sacks-corporation.github.io/bingolazo/web/`
- app: `https://sacks-corporation.github.io/bingolazo/app/`

Al compilar y en `vite preview`, cada cliente usa como `base` de Vite `/bingolazo/web/` o `/bingolazo/app/`; en desarrollo, `/`. Las rutas usan `#` (por ejemplo `.../app/#/ruta`), porque GitHub Pages no reenvía las rutas profundas a `index.html`.

### API en Render

Comandos desde la raíz del monorepo:

```sh
npm ci --include=dev        # nest build necesita las devDependencies aunque NODE_ENV sea production
npm run build:api
npm run start:api           # node dist/main
```

Ruta de health check: `/health` (responde `{ "status": "ok" }`; solo indica que el proceso está vivo, no consulta MongoDB). Definir `CORS_ORIGINS` y las variables `MONGODB_*` en el servicio. `CORS_ORIGINS` ya incluye por defecto `https://sacks-corporation.github.io`, el origen de GitHub Pages.

## Conexión con la API

En desarrollo los clientes llaman a `/api` y Vite (también en `vite preview`) reenvía esas llamadas a `http://localhost:3000` quitando el prefijo `/api`. Así el navegador solo habla con Vite y funciona también desde un celular, donde `localhost` apuntaría al propio teléfono. Las rutas de la API no llevan prefijo.

Para probar `app/` desde el celular, conectalo a la misma red que la PC y abrí `http://<IP de la PC>:5174` (puede que el firewall de Windows pida permitir Node.js).

En producción hay que definir `VITE_API_URL` (en los clientes, al compilarlos) y `CORS_ORIGINS` (en la API, con los orígenes de web y app).

## Variables de entorno

Copiá el `.env.example` de cada workspace a `.env` para cambiar los valores por defecto:

- `api/.env.example`: `PORT` (entero entre 1 y 65535; por defecto 3000, la API no arranca si es inválido) y `CORS_ORIGINS` (orígenes permitidos separados por comas; por defecto los de `web` y `app` en local y `https://sacks-corporation.github.io`).
- `web/.env.example` y `app/.env.example`: `VITE_API_URL`, comentada: solo hace falta en producción o si la API está en otro host. Sin ella se usa el proxy `/api`.

## Base de datos

La API usa MongoDB Atlas con Mongoose. En `api/.env` hay que definir `MONGODB_HOST` (solo el host, sin `mongodb+srv://`, credenciales ni rutas), `MONGODB_DB_NAME`, `MONGODB_USERNAME` y `MONGODB_PASSWORD` (usuario de Atlas > Database Access). Las cuatro son obligatorias: si falta alguna la API no arranca. Nunca subas credenciales al repositorio.

La IP desde la que se conecta la API tiene que estar habilitada en Atlas > Network Access. Si la conexión falla, la API corta el arranque en unos segundos. Los tests no se conectan a Atlas.

## Otros comandos

```sh
npm run build
npm run lint
npm run format:check
npm run typecheck                                     # tipos de la API, tests incluidos
npm test                                              # tests unitarios de la API
npm run test:e2e --workspace @bingolazo/api           # tests e2e de la API
```
