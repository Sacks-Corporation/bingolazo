---
name: code-reviewer
description: Revisa en varias pasadas el código desarrollado, con el agente code-reviewer.
argument-hint: '[archivos, rama o tema a revisar]'
disable-model-invocation: true
context: fork
agent: code-reviewer
background: false
---

Revisá el código de Bingolazo siguiendo tu proceso completo, con un mínimo de 2 pasadas.

Alcance indicado por el usuario (si está vacío, los cambios sin commitear): $ARGUMENTS
