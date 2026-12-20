# Frontend (`app/` y `web/`)

Los dos clientes siguen la misma estructura. Los estilos se hacen con Tailwind CSS.

## Carpetas dentro de `src/`

- `api/`: la instancia de axios (una sola) y las llamadas a los endpoints, divididas por módulo.
- `router/`: manejo de las rutas. Los clientes se publican en GitHub Pages, que no reenvía las rutas a `index.html`:
  - `web/` usa `createHashRouter`.
  - `app/` usa `createBrowserRouter`, sin `#`. Las rutas van en `router/paths.ts` y no llevan parámetros: al compilar se genera un `.html` por cada una.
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

Los componentes propios de una página van directamente dentro de la carpeta de esa página, sin una carpeta `components/` intermedia, y siguen el mismo esquema:

```
pages/
  Register/
    index.tsx
    Register.container.tsx
    Register.tsx
    RegisterForm/
      index.tsx
      RegisterForm.container.tsx
      RegisterForm.tsx
```

```tsx
// pages/Register/index.tsx
export { RegisterContainer as Register } from './Register.container';

// pages/Register/Register.container.tsx
import { Register } from './Register';

export function RegisterContainer() {
  const { register, isLoading } = useRegister();

  return <Register isLoading={isLoading} onSubmit={register} />;
}
```

## Tests

No se escriben tests en `app/` ni en `web/`. Solo tiene tests la API.
