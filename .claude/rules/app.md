---
paths:
  - 'app/**'
---

# App del jugador (`app/`): exclusiva para celular

Esta regla aplica solo a `app/`. No aplica a `web/`, que es la vista para TV.

- Todas las pantallas se diseñan y desarrollan para celular, sin variantes de escritorio.
- Si alguien entra desde una PC, no ve la app: ve un aviso a pantalla completa del estilo "Bingolazo está disponible solo para celular", con la indicación de abrirla desde el teléfono.
- Ese control va en un único lugar, por encima del router, para que cubra todas las rutas. No repetirlo en cada página.
- No detectar la PC solo por el ancho de pantalla: el cartón digital se usa con el celular en horizontal y supera los 800 px. Usar el tipo de puntero (`(pointer: coarse)`).
