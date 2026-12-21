---
name: context-analizer
description: Analiza uno o más archivos de contexto con el agente context-analizer, borra los que están en el proyecto y le manda las órdenes al developer.
argument-hint: '<archivo de contexto> [más archivos...] [qué desarrollar]'
disable-model-invocation: true
model: claude-opus-5-5
---

Indicado por el usuario (las rutas de uno o más archivos de contexto y, opcionalmente, qué desarrollar): $ARGUMENTS

Seguí estos pasos en orden. Al escribir este comando, el usuario ya autorizó usar los agentes `context-analizer` y `developer`, y borrar los archivos según el paso 3.

## 1. Ubicar los archivos

Separá las rutas de la indicación de qué desarrollar: las rutas van primero y pueden estar separadas por espacios, comas o "y". Si no se indicó ninguna, o alguna no existe, preguntá cuál es y frená antes de analizar las demás. No elijas un archivo parecido por tu cuenta.

## 2. Analizarlos

Llamá una sola vez al agente `context-analizer` con todas las rutas absolutas y, si la hay, la indicación del usuario. No uses un agente por archivo: tiene que compararlos entre sí. No leas vos los archivos: trabajá con el informe. Esperá a que termine antes de seguir.

Si falta algo o no queda claro, pedíselo al mismo agente ahora, mientras los archivos todavía existen.

## 3. Borrarlos

Evaluá cada archivo por separado y borralo solo si cumple las tres condiciones:

- El informe llegó y confirma que ese archivo se leyó completo.
- El archivo está dentro de la carpeta del proyecto. Si está afuera, no lo toques.
- Es un documento de contexto. Si es código, configuración, `README.md`, `CLAUDE.md` o algo de `.claude/`, no lo borres y avisá.

Borrá únicamente los archivos indicados, no su carpeta ni otros parecidos. Si alguno no se pudo leer completo, no borres ninguno, avisá y frená.

## 4. Definir las órdenes

Con el informe, armá el plan de desarrollo. Lo que está en "Sin definir" o en "Contradicciones entre archivos" no está decidido: si algo cambia el resultado, preguntáselo al usuario antes de seguir, con la sugerencia del informe si la hay. Los detalles menores resolvelos vos y anotalos en el plan.

Si el contexto es solo informativo y no se desprende nada para desarrollar, contá lo importante y terminá acá.

## 5. Mandarlas al developer

Llamá al agente `developer` con el plan. No ve esta conversación ni los archivos borrados, así que incluí todo lo que necesita:

- Objetivo y alcance, y también qué queda afuera.
- Pasos concretos, con los archivos a tocar y los que sirven de ejemplo.
- Decisiones tomadas, valores exactos y opciones descartadas que podría repetir por error.
- Cómo se comprueba que está terminado.

Si el developer frena por algo sin definir, resolvelo, o preguntale al usuario si la decisión es suya, y continuá con el mismo agente.

## 6. Informar

Contale al usuario qué se desarrolló, el resultado de las verificaciones, qué decidiste por tu cuenta, qué quedó pendiente y qué archivos se borraron. No inicies una revisión de código: eso lo pide el usuario.
