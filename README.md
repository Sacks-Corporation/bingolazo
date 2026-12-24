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

`web/` tiene la pantalla de ingreso con Google (`/login`) y, al entrar, la de playlist y ajustes de la partida (`/game-setup`), que crea la sala y pasa a la sala de espera (`/room-setup?room=<id>`), con el QR y el código para entrar, el listado de jugadores (se completa en vivo) y el botón "Iniciar", que empieza la partida y pasa a la pantalla del juego (`/game?room=<id>`), que hace sonar un fragmento de cada canción sin mostrar su título, lo revela en un intervalo con cuenta regresiva (con un pitido por segundo) y sigue sola, con controles para pausar, repetir o adelantar; cuando un jugador canta bingo la música se detiene y se pasa a la verificación (`/game-verify?room=<id>`), que con un cartón digital muestra si ganó o qué canciones le faltan y con uno físico lista las canciones que sonaron para que el anfitrión lo dé por válido o vuelva al juego; ante un ganador se puede seguir jugando con el resto (si quedan más de dos jugadores en juego) o crear una partida nueva; `app/` tiene el ingreso del jugador (`/register`), que pide el nombre y el tipo de cartón y, si no se llegó con el QR, también el código de la sala; después de entrar muestra un mensaje de espera provisorio y, cuando empieza la partida, quien juega con cartón digital pasa a su cartón (`/game-board`), que se usa con el celular en horizontal y canta bingo solo al completarse, y quien juega con cartón físico pasa al botón de bingo (`/bingo-button`), que muestra por qué canción va la partida, avisa al anfitrión (salvo que todavía no hayan sonado canciones suficientes para completar un cartón) y se puede cancelar. `app/` está pensada para celular y desde una PC muestra un aviso.

## Publicación

Todo se publica desde `main`: `web/` y `app/` en GitHub Pages y `api/` en Render.

- web: `https://sacks-corporation.github.io/bingolazo/web/`
- app: `https://sacks-corporation.github.io/bingolazo/app/`
- api: `https://bingolazo.onrender.com`

`.github/workflows/deploy-pages.yml` compila y publica `web/` y `app/` con cada push a `main` que los toque, o a mano desde Actions. `VITE_API_URL` y `VITE_GOOGLE_CLIENT_ID` salen de las variables de Actions del repositorio (son públicas, quedan en el código compilado) y `VITE_APP_URL` está fija en el workflow. Si cambia una variable hay que volver a correr el workflow.

Al compilar y en `vite preview`, cada cliente usa como `base` de Vite `/bingolazo/web/` o `/bingolazo/app/`; en desarrollo, `/`. GitHub Pages no reenvía las rutas profundas a `index.html`: por eso los dos generan al compilar un `.html` por cada ruta de su `src/router/paths.ts` (`login.html` responde en `.../web/login` y `register.html`, en `.../app/register`). Las rutas no llevan parámetros: en `web/` el id de la sala va en la query. Una dirección que no existe muestra el 404 de GitHub.

### API en Render

Comandos desde la raíz del monorepo:

```sh
npm ci --include=dev        # nest build necesita las devDependencies aunque NODE_ENV sea production
npm run build:api
npm run start:api           # node dist/main
```

Ruta de health check: `/health` (responde `{ "status": "ok" }`; solo indica que el proceso está vivo, no consulta MongoDB). Definir `NODE_VERSION` (la de `.nvmrc`), `CORS_ORIGINS`, las variables `MONGODB_*` y las de ingreso con Google (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_TOKEN_KEY` y `JWT_SECRET`) en el servicio. `CORS_ORIGINS` ya incluye por defecto `https://sacks-corporation.github.io`, el origen de GitHub Pages.

## Conexión con la API

En desarrollo los clientes llaman a `/api` y Vite (también en `vite preview`) reenvía esas llamadas a `http://localhost:3000` quitando el prefijo `/api`. Así el navegador solo habla con Vite y funciona también desde un celular, donde `localhost` apuntaría al propio teléfono. Las rutas de la API no llevan prefijo. Vite también reenvía `/socket.io` (con WebSocket) a la API, sin reescribir la ruta.

El QR de la sala apunta a `<VITE_APP_URL>/register?code=<CÓDIGO>`. Para probar `app/` desde el celular, conectalo a la misma red que la PC y abrí `http://<IP de la PC>:5174` (puede que el firewall de Windows pida permitir Node.js).

En producción hay que definir `VITE_API_URL` (en los clientes, al compilarlos) y `CORS_ORIGINS` (en la API, con los orígenes de web y app). En el build de GitHub Pages de `web/` también hay que definir `VITE_GOOGLE_CLIENT_ID` y `VITE_APP_URL`.

## Variables de entorno

Copiá el `.env.example` de cada workspace a `.env` para cambiar los valores por defecto:

- `api/.env.example`: `PORT` (entero entre 1 y 65535; por defecto 3000, la API no arranca si es inválido) y `CORS_ORIGINS` (orígenes permitidos separados por comas; por defecto los de `web` y `app` en local y `https://sacks-corporation.github.io`).
- `api/.env.example` también lleva `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_TOKEN_KEY` (64 caracteres hexadecimales) y `JWT_SECRET` (mínimo 32 caracteres), todas obligatorias: si falta alguna o no tiene el largo indicado, la API no arranca. Ver [Ingreso con Google](#ingreso-con-google).
- `web/.env.example` y `app/.env.example`: `VITE_API_URL`, comentada: solo hace falta en producción o si la API está en otro host. Sin ella se usa el proxy `/api`.
- `web/.env.example` también lleva `VITE_GOOGLE_CLIENT_ID`: el mismo ID de cliente que `GOOGLE_CLIENT_ID`. Es público, no es un secreto.
- `web/.env.example` también lleva `VITE_APP_URL`: la dirección de `app/`, con o sin barra final, que va dentro del QR de la sala. En desarrollo, la IP de la PC en la red con el puerto 5174 (por ejemplo `http://192.168.0.10:5174`), nunca `localhost`: desde el celular apuntaría al propio teléfono. En producción, `https://sacks-corporation.github.io/bingolazo/app/`. Sin ella la sala muestra un aviso en lugar del QR.

## Base de datos

La API usa MongoDB Atlas con Mongoose. En `api/.env` hay que definir `MONGODB_HOST` (solo el host, sin `mongodb+srv://`, credenciales ni rutas), `MONGODB_DB_NAME`, `MONGODB_USERNAME` y `MONGODB_PASSWORD` (usuario de Atlas > Database Access). Las cuatro son obligatorias: si falta alguna la API no arranca. Nunca subas credenciales al repositorio.

La IP desde la que se conecta la API tiene que estar habilitada en Atlas > Network Access. Si la conexión falla, la API corta el arranque en unos segundos. Los tests no se conectan a Atlas.

## Salas

`POST /bingo/rooms` (con sesión) crea una sala a partir de `{ playlistId, interval, duration, size }` y devuelve `{ id, code, game }`. `interval` va de 3 a 15 segundos, `duration` es 30, 45 o 60 segundos y `size` es 3, 4 o 5 (cartones de 3 × 3 a 5 × 5). La playlist puede ser del usuario o de otro canal. Responde 404 si no existe o es privada de otro canal y 422 si es privada del usuario o no tiene videos suficientes para el cartón (9, 16 o 25), además del 403 y el 503 de YouTube.

`GET /bingo/rooms/:id` (con sesión) devuelve lo mínimo para la sala de espera: `{ code, playlistTitle, videoCount, duration }`. El título y la cantidad de videos se copian de la playlist al crear la sala, para no volver a consultar YouTube. Responde 404 si la sala no existe, venció o es de otro anfitrión.

`GET /bingo/rooms/:id/players` (con sesión) devuelve los jugadores de la sala en orden de llegada, como `[{ id, name, cardType }]`, con los mismos 404 que el endpoint anterior. La base es la fuente de verdad: `web/` pide la lista al abrir la sala de espera, al recargar y en cada reconexión, así que no se pierde nadie.

`POST /bingo/rooms/:id/start` (con sesión, sin body) inicia la partida: lee de YouTube los videos de la playlist que se pueden reproducir (sin privados, borrados ni repetidos), los mezcla y los guarda en `game.songs` en el orden en que van a sonar, arma un cartón para cada jugador en `game.cards`, pasa `game.status` de `waiting` a `playing`, avisa a los jugadores por WebSocket y responde 204. Si ya estaba en juego también responde 204, sin cambiar nada. Responde 409 si todavía no entró ningún jugador o la partida ya terminó, 422 si la playlist ya no existe o ya no tiene videos suficientes para el cartón, los mismos 404 que los endpoints anteriores y el 403 y el 503 de YouTube.

Los cartones se arman para que se parezcan lo menos posible entre sí (`api/src/bingo/card-generator.ts`): mientras alcancen las canciones no se repite ninguna entre cartones y, cuando no alcanzan, se reparten las coincidencias para que ningún par comparta muchas. Dos cartones solo salen iguales si no quedan combinaciones libres (por ejemplo, si la playlist tiene justo las canciones de un cartón). El orden de las canciones dentro de cada cartón es al azar.

`GET /bingo/rooms/:id/songs` (con sesión) devuelve lo que necesita la pantalla del juego: `{ duration, interval, songs, playback }`, con `songs` como `[{ id, title, start }]` en el orden en que suenan y `playback` como `{ current, phase, isPaused, elapsed, played }`. `current` es la posición de la canción actual, `phase` es `playing`, `interval` o `finished`, `elapsed`, los segundos que van del fragmento o del intervalo (se actualiza al pausar y al cambiar de fase), y `played`, las posiciones de las que ya se revelaron, en orden. Responde 404 como los anteriores y 409 si la partida no empezó o ya terminó.

`PUT /bingo/rooms/:id/playback` (con sesión) guarda ese `playback`, siempre completo (repetirlo no cambia nada y, si se pierde un pedido, el siguiente lo corrige), avisa a los jugadores y responde 204. Responde 400 si el cuerpo es inválido o alguna posición no está en la partida, y los mismos 404 y 409. Con esto la pantalla del juego retoma donde estaba si se recarga.

`POST /bingo/:id/verify` (con sesión) verifica el bingo de un jugador a partir de `{ playerId }`, sin cambiar nada, y responde 200 con `{ cardType, song, player, canContinue }` más lo propio de cada cartón. `song` es el número de la canción actual y `canContinue`, si quedan más de dos jugadores sin ganar (contando al que canta). Con `cardType: "digital"` compara las canciones de su cartón con las que ya sonaron, incluida la que está sonando, y suma `isValid` y `card`, que es `{ number, size, songs }`, con `songs` como `[{ id, title, isPlayed }]`. Con `cardType: "physical"` suma `songs`, las que ya sonaron, como `[{ id, number, title }]`. Responde 400 si `playerId` no es un id, 404 si la sala o el jugador no existen y 409 si la partida no está en juego o el jugador con cartón digital no tiene cartón.

`POST /bingo/:id/winners` (con sesión) guarda en `game.winners` a un jugador que completó su cartón, a partir de `{ playerId }`, saca su bingo de los pendientes y responde 204; repetirlo no cambia nada. El primero desde que se detuvo la música queda en `game.roundWinner`: es el ganador que se destaca, aunque otros también completen, y se borra al reanudar. Responde 400 y 404 como el anterior, y 409 si la partida no está en juego, si no quedan jugadores suficientes para seguir (salvo que haya otro bingo pendiente, que hay que verificar igual) o si el cartón digital no está completo (el físico lo decide el anfitrión, pero también responde 409 si todavía no sonaron `size` × `size` canciones).

`GET /bingo/:id/calls` (con sesión) devuelve los bingos que el anfitrión todavía no resolvió: `{ players, winner, canResume }`. `players` va en orden de llegada, como `[{ id, name, cardType }]`; `winner` es el ganador de la ronda o `null`, y `canResume`, si quedan jugadores para seguir. `web/` los verifica de a uno y no reanuda la música mientras quede alguno. `DELETE /bingo/:id/calls/:playerId` (con sesión) descarta uno y responde 204; el jugador sigue en juego y puede volver a cantar. Los dos responden 404 si la sala no existe y 409 si la partida no está en juego.

`GET /bingo/app/songs` (con el token del jugador) devuelve su cartón como `{ number, size, songs }`, con `songs` como `[{ id, title }]` (`id` es el del video de YouTube), fila por fila. Es siempre el mismo; quien entra con la partida empezada recibe el suyo la primera vez que lo pide. Responde 409 si la partida todavía no empezó (o terminó sin que tuviera cartón). Las canciones que marca el jugador no pasan por la API: `app/` las guarda en `localStorage`, para no perderlas al recargar.

`POST /auth/app/register` (público) suma un jugador a una sala a partir de `{ code, name, cardType }` y devuelve `{ token, player }`, con `player` como `{ id, name, cardType, roomCode }`. `name` lleva hasta 20 caracteres y `cardType` es `digital` o `physical`. No crea un usuario: el jugador se guarda en `players`, dentro de la sala, y se borra con ella. Responde 404 si no hay una sala con ese código. El resto de los endpoints de `app/` llevan `PlayerGuard`, que pide ese token en `Authorization: Bearer <token>` y responde 401 si la sala venció o el jugador ya no está en ella. El token del anfitrión no sirve ahí.

`GET /auth/app/me` (con el token del jugador) devuelve ese mismo `player`. `app/` guarda el token en `localStorage` y lo usa al abrirse para reconocer a quien ya entró: si recarga o vuelve a escanear el QR de su sala, no se registra de nuevo.

Cada sala es un documento de la colección `rooms` con la partida en curso adentro, en `game`: lo que sobrevive a una revancha va en la sala y lo que se reinicia, en `game`. MongoDB borra las salas solas a las 24 horas de creadas.

### WebSocket

La API acepta conexiones Socket.IO en el mismo puerto, para avisarles a `web/` y a `app/` lo que pasa en su sala. El token (el del anfitrión o el del jugador) va en el handshake (`auth: { token }`, nunca en la URL); sin token, con uno inválido o el de un jugador que ya no está en la sala, se rechaza la conexión con el error `unauthorized`. Cada jugador queda al conectarse en el grupo de los jugadores de su sala, separado del grupo del anfitrión, y no puede usar `join-room`; el anfitrión, a su vez, no puede usar `bingo` ni `cancel-bingo`. `CORS_ORIGINS` se aplica también acá, pero solo frena los pedidos HTTP de Socket.IO, no una conexión WebSocket directa: lo que protege la sala es el token.

- `join-room` (cliente a API): el cuerpo es el id de la sala y el ack, `{ ok: boolean }`. Solo el anfitrión de la sala entra a su grupo; con una sala ajena, inexistente o un id inválido responde `{ ok: false }`.
- `player-joined` (API a cliente): `{ roomId, player: { id, name, cardType } }`. Llega a quien está en el grupo de la sala cuando un jugador se registra con `POST /auth/app/register`.
- `bingo` y `cancel-bingo` (jugador a API, sin cuerpo): el jugador canta bingo o se arrepiente; el ack es `{ ok: boolean }`. Responde `{ ok: false }` si la partida no está en juego o el jugador ya no está en la sala. Con cartón físico, `bingo` responde `{ ok: false, reason: "too-early" }`, sin avisarle al anfitrión ni cortar la música, si todavía no sonaron tantas canciones como entran en un cartón (9, 16 o 25, contando la que está sonando). La API lo suma a `game.calls`, o lo saca, y le avisa al anfitrión: quien pausa la música y pide la verificación es `web/`. El mismo jugador puede cantar bingo más de una vez: si seguía pendiente conserva su lugar y, si había cancelado, va al final. Uno ya guardado como ganador recibe `{ ok: true }`, pero no se le avisa al anfitrión.
- `bingo-called` (API al anfitrión): `{ roomId, player: { id, name, cardType } }`, cuando un jugador de la sala canta bingo. `bingo-cancelled` (API al anfitrión): `{ roomId, playerId }`, cuando lo cancela. Llegan a quien está en el grupo de la sala.
- `game-started` (API a jugadores, sin cuerpo): llega a los jugadores de la sala cuando el anfitrión la inicia, y también al conectarse si la partida ya estaba en juego, así no se pierde aunque el jugador se conecte tarde o recargue la página.
- `playback-changed` (API a jugadores): `{ song, total, phase, isPaused }`, con `song` desde 1. Llega al iniciar la partida, con cada `PUT .../playback` y al conectarse con la partida en juego, después de `game-started`. No lleva el título ni el id del video: el celular delataría la canción.

### Fragmento de cada canción

Al iniciar la partida la API pide a YouTube la duración de cada video (de a 50) y saca los que no se pueden insertar en otro sitio. Cada fragmento arranca en un segundo al azar entre el 25 % y el 60 % del video, para saltear la intro, sin acercarse a menos de 10 segundos del final (`api/src/bingo/fragment-start.ts`). Si el video es corto arranca lo más tarde que entra, y en 0 si no entra o no se sabe cuánto dura (por ejemplo, si falla ese pedido: la partida arranca igual). El segundo queda guardado, así que repetir una canción repite el mismo fragmento.

El reproductor queda tapado mientras suena la canción. **Antes de publicar hay que revisarlo:** las reglas de la API de YouTube no permiten taparlo ([Required Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality), "Overlays and frames"). Sirve para jugar en casa.

## Ingreso con Google

Es la única forma de ingresar. `web/` abre el popup de Google Identity Services y manda el código de autorización a `POST /auth/google`; la API lo canjea con Google, crea o actualiza al usuario y devuelve un JWT propio (dura 7 días) que `web/` guarda en `localStorage`. `GET /auth/me` devuelve el usuario de la sesión. Se piden los permisos `openid`, `email`, `profile` y `youtube.readonly` (solo lectura).

`GET /youtube/playlists` devuelve las playlists propias del usuario, incluidas las privadas (que el reproductor no puede usar). YouTube no permite listar las que guardó de otros canales; para usar una de esas se pega su link en `web/`, que la busca con `GET /youtube/playlists/:id` (404 si no existe o es privada de otro canal). Para leerlas, la API guarda el refresh token de Google cifrado con `GOOGLE_TOKEN_KEY`. Los dos endpoints responden 403 si hay que volver a ingresar con Google (no se dio el permiso, venció o se revocó) y 503 si YouTube no está disponible.

### Crear el cliente OAuth en Google Cloud

1. En [Google Cloud Console](https://console.cloud.google.com/) creá un proyecto (o usá uno existente).
2. En APIs y servicios > Biblioteca, habilitá **YouTube Data API v3**.
3. En Google Auth Platform, configurá la app:
   - **Público**: tipo de usuario **Externo**. Mientras siga en modo "Testing", cargá como usuario de prueba a cada anfitrión (máximo 100); los demás no pueden ingresar.
   - **Acceso a los datos**: permisos `openid`, `email`, `profile` y `https://www.googleapis.com/auth/youtube.readonly`.
4. En APIs y servicios > Credenciales > Crear credenciales > ID de cliente de OAuth, elegí el tipo **Web application**.
5. En **Orígenes autorizados de JavaScript** agregá, sin ruta ni barra final:
   - `http://localhost`
   - `http://localhost:5173`
   - `https://sacks-corporation.github.io`
6. No hace falta cargar URIs de redireccionamiento: el popup no las usa.
7. Copiá el ID de cliente a `GOOGLE_CLIENT_ID` (`api/.env`) y a `VITE_GOOGLE_CLIENT_ID` (`web/.env`), y el secreto del cliente a `GOOGLE_CLIENT_SECRET` (`api/.env`). Generá `GOOGLE_TOKEN_KEY` y `JWT_SECRET` como indica `api/.env.example`. Nunca subas esos tres secretos al repositorio.

En modo "Testing" el permiso de YouTube vence a los 7 días y hay que volver a ingresar. Google puede no mandar un refresh token nuevo si la persona ya había aceptado el permiso: si después de ingresar `GET /youtube/playlists` sigue respondiendo 403 (por ejemplo, con otra base de datos), quitale el acceso a Bingolazo en https://myaccount.google.com/connections e ingresá de nuevo.

En desarrollo el ingreso funciona solo abriendo `web/` desde `http://localhost:5173`: Google no acepta como origen la IP de la red (por ejemplo `http://192.168.x.x:5173`).

En Render hay que definir `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_TOKEN_KEY` y `JWT_SECRET`; en el build de GitHub Pages de `web/`, `VITE_GOOGLE_CLIENT_ID` (y `VITE_API_URL`; también `VITE_APP_URL`).

## Otros comandos

```sh
npm run build
npm run lint
npm run format:check
npm run typecheck                                     # tipos de la API, tests incluidos
npm test                                              # tests unitarios de la API
npm run test:e2e --workspace @bingolazo/api           # tests e2e de la API
```
