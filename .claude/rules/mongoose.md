---
paths:
  - 'api/**'
---

# Base de datos (`api/`): MongoDB con Mongoose

La única base de datos del proyecto es MongoDB Atlas, a través de Mongoose y `@nestjs/mongoose`. No usar bases locales ni en memoria, otros motores ni otro ORM.

Documentación: https://mongoosejs.com/docs/ y https://docs.nestjs.com/data/mongodb

## Conexión y credenciales

- La conexión se configura una sola vez, con `MongooseModule.forRootAsync()` y `ConfigService`. Los módulos de features no abren conexiones.
- Variables en `api/.env`: `MONGODB_HOST`, `MONGODB_DB_NAME`, `MONGODB_USERNAME` y `MONGODB_PASSWORD`. Se validan al arrancar.
- Usuario y contraseña se pasan con las opciones `user` y `pass` de Mongoose, sin armarlos dentro de la URI.
- Las credenciales viven solo en `api/.env`, que git ignora. Nunca escribirlas en código, tests, documentación, commits ni logs, ni mostrar el contenido de ese archivo. `api/.env.example` lleva los nombres de las variables sin valores reales.

## Schemas y modelos

- Cada schema va en la carpeta de su módulo: `src/<módulo>/schemas/<nombre>.schema.ts`.
- Definirlos con los decoradores `@Schema()` y `@Prop()` y `SchemaFactory.createForClass()`, y exportar el tipo `HydratedDocument` correspondiente. Usar `timestamps: true`.
- Registrarlos con `MongooseModule.forFeature()` en el módulo dueño del schema.
- Declarar en el schema lo que la base debe garantizar: `required`, `enum`, `unique` e índices. Esto no reemplaza la validación de los DTO.

## Acceso a datos

- Los modelos se inyectan con `@InjectModel()` solo en los services. Los controllers no acceden a la base.
- En lecturas que no modifican el documento, usar `.lean()`.
- Validar los ids recibidos antes de consultar, y responder 404 cuando el documento no existe.
- No devolver campos sensibles en las respuestas.
- Si una operación modifica varios documentos que deben quedar consistentes, usar una transacción con la conexión inyectada por `@InjectConnection()`.

## Tests

Los tests nunca se conectan a Atlas ni leen las credenciales reales.

- Unitarios: mockear el modelo con `getModelToken()`.
- End-to-end: reemplazar la conexión y los modelos con `overrideProvider()`, y definir valores falsos para las variables `MONGODB_*`.
