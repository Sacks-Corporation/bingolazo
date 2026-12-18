# API (`api/`)

- Seguir la estructura y las convenciones por defecto de NestJS: un módulo por feature, con su controller y su service.
- Un único controller por módulo para las dos plataformas; no crear controllers separados para `app` y `web`.
- El prefijo `app/` va en la ruta del método, nunca en `@Controller()`:
  - Endpoints de `web`: sin prefijo, `users/register`.
  - Endpoints de `app`: con `app/`, `users/app/register`.

```ts
@Controller('users')
export class UsersController {
  @Post('app/register')
  registerApp() {}

  @Post('register')
  registerWeb() {}
}
```

## Tests

La API es el único workspace con tests. Se siguen las prácticas de la documentación de NestJS: https://docs.nestjs.com/fundamentals/testing

- Herramientas: Vitest, `@nestjs/testing` y Supertest. No usar Jest.
- Unitarios: cada controller y cada service lleva su `*.spec.ts` al lado del archivo que prueba. Armar el módulo con `Test.createTestingModule()` y mockear las dependencias con `vi.fn()` y `vi.spyOn()`.
- End-to-end: los endpoints de cada módulo se prueban en `api/test/*.e2e-spec.ts` con Supertest, tanto los de `web` como los de `app/`. Reemplazar servicios externos con `overrideProvider()` y cerrar la aplicación en `afterAll`.
- Probar también los casos de error (validación, permisos, recurso inexistente), no solo el camino feliz.
- Si los tests todavía no están configurados, instalar esas herramientas en `@bingolazo/api` y agregar los scripts `test` y `test:e2e` como parte de la tarea.
