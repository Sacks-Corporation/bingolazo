# Diseño

El diseño de Bingolazo está en este canvas: https://claude.ai/artifact/QNL4BNfBFgcyhGPKKXkCZE

Consultarlo antes de crear o modificar cualquier pantalla de `app/` o `web/`, sin esperar a que el prompt incluya la URL.

- Leerlo con las herramientas de artifacts (listar archivos y leer archivo), no como una página web.
- `project/canvas.json` tiene la lista actualizada de pantallas, con título y tamaño.
- Cada pantalla es un archivo `project/<nombre>.dc.html`:
  - `Main` (ingreso) y `Host-*`: anfitrión, van en `web/`.
  - `Jugador-*`: jugador, van en `app/`.
- Los archivos del canvas usan estilos inline: pasarlos a clases de Tailwind y a la estructura de componentes del proyecto, no copiarlos tal cual.
