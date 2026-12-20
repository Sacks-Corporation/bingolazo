export function NotFoundPage() {
  return (
    <main className="pad-safe flex flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
        <h1 className="font-display text-5xl font-bold text-felt">404</h1>
        <p className="text-ink-muted">La página que buscás no existe.</p>
      </div>
    </main>
  );
}
