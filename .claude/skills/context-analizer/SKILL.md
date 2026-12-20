---
name: context-analizer
description: Analiza un archivo de contexto con el agente context-analizer, lo borra si está en el proyecto y le manda las órdenes al developer.
argument-hint: '<archivo de contexto> [qué desarrollar]'
disable-model-invocation: true
model: claude-opus-5-5
---

Indicado por el usuario (la ruta del archivo de contexto y, opcionalmente, qué desarrollar): $ARGUMENTS

Seguí estos pasos en orden. Al escribir este comando, el usuario ya autorizó usar los agentes `context-analizer` y `developer`, y borrar el archivo según el paso 3.

## 1. Ubicar el archivo

Si no se indicó ninguno, o la ruta no existe, preguntá cuál es y frená. No elijas uno parecido por tu cuenta.

## 2. Analizarlo

Llamá al agente `context-analizer` con la ruta absoluta y, si la hay, la indicación del usuario. No leas vos el archivo: trabajá con el informe. Esperá a que termine antes de seguir.

Si falta algo o no queda claro, pedíselo al mismo agente ahora, mientras el archivo todavía existe.

## 3. Borrarlo

Borrá el archivo solo si se cumplen las tres condiciones:

- El informe llegó y confirma que se leyó completo.
- El archivo está dentro de la carpeta del proyecto. Si está afuera, no lo toques.
- Es un documento de contexto. Si es código, configuración, `README.md`, `CLAUDE.md` o algo de `.claude/`, no lo borres y avisá.

Borrá únicamente ese archivo, no su carpeta ni otros parecidos. Si el análisis falló, dejalo donde está, avisá y frená.

## 4. Definir las órdenes

Con el informe, armá el plan de desarrollo. Lo que está en "Sin definir" no está decidido: si algo cambia el resultado, preguntáselo al usuario antes de seguir, con la sugerencia del informe si la hay. Los detalles menores resolvelos vos y anotalos en el plan.

Si el contexto es solo informativo y no se desprende nada para desarrollar, contá lo importante y terminá acá.

## 5. Mandarlas al developer

Llamá al agente `developer` con el plan. No ve esta conversación ni el archivo borrado, así que incluí todo lo que necesita:

- Objetivo y alcance, y también qué queda afuera.
- Pasos concretos, con los archivos a tocar y los que sirven de ejemplo.
- Decisiones tomadas, valores exactos y opciones descartadas que podría repetir por error.
- Cómo se comprueba que está terminado.

Si el developer frena por algo sin definir, resolvelo, o preguntale al usuario si la decisión es suya, y continuá con el mismo agente.

## 6. Informar

Contale al usuario qué se desarrolló, el resultado de las verificaciones, qué decidiste por tu cuenta, qué quedó pendiente y si el archivo se borró. No inicies una revisión de código: eso lo pide el usuario.
