import { Outlet } from 'react-router';

// Ocupa el alto visible (dvh). Las páginas llenan este espacio con `flex-1` y
// aplican `pad-safe` en su raíz para respetar las áreas seguras sin dejar
// franjas de otro color.
export function MobileLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <Outlet />
    </div>
  );
}
