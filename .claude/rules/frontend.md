# Frontend (`app/` y `web/`)

Los dos clientes siguen la misma estructura. Los estilos se hacen con Tailwind CSS.

## Carpetas dentro de `src/`

- `api/`: la instancia de axios (una sola) y las llamadas a los endpoints, divididas por módulo.
- `router/`: manejo de las rutas. Los clientes se publican en GitHub Pages, que no reenvía las rutas a `index.html`:
  - Los dos usan `createBrowserRouter`, sin `#`. Las rutas van en `router/paths.ts` y no llevan parámetros: al compilar se genera un `.html` por cada una.
  - En `web/`, el id de la sala va en la query (`/game?room=<id>`) y se lee con `useRoomId`.
- `hooks/`: custom hooks, divididos por módulo.
- `context/`: contextos de React. Como mínimo, el de auth.
- `types/`: tipados, divididos por módulo.
- `components/`: componentes comunes, reutilizables entre páginas.
- `pages/`: páginas.

Los módulos iniciales son `auth` y `bingo`.

## Componentes y páginas

Cada componente y cada página es una carpeta con tres archivos:

- `index.tsx`: importa el container y lo exporta renombrado, para poder importar directamente la carpeta.
- `Componente.container.tsx`: toda la lógica (estado, hooks, llamadas a la API, handlers). Renderiza `Componente.tsx` y le pasa todo por props.
- `Componente.tsx`: solo el JSX y las props que recibe del container.

Las páginas terminan en `Page` (`RegisterPage`, `GameBoardPage`, `NotFoundPage`): la carpeta, los archivos y el componente. Sus componentes propios no llevan el sufijo.

Los componentes propios de una página van directamente dentro de la carpeta de esa página, sin una carpeta `components/` intermedia, y siguen el mismo esquema:

```
pages/
  RegisterPage/
    index.tsx
    RegisterPage.container.tsx
    RegisterPage.tsx
    RegisterForm/
      index.tsx
      RegisterForm.container.tsx
      RegisterForm.tsx
```

```tsx
// pages/RegisterPage/index.tsx
export { RegisterPageContainer as RegisterPage } from './RegisterPage.container';

// pages/RegisterPage/RegisterPage.container.tsx
import { RegisterPage } from './RegisterPage';

export function RegisterPageContainer() {
  const { register, isLoading } = useRegister();

  return <RegisterPage isLoading={isLoading} onSubmit={register} />;
}
```

## Tests

No se escriben tests en `app/` ni en `web/`. Solo tiene tests la API.
