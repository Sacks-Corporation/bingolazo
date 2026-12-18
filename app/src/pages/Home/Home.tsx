interface HomeProps {
  clientName: string;
}

export function Home({ clientName }: HomeProps) {
  return (
    <main className="pad-safe flex flex-1 flex-col bg-felt text-cream">
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
        <h1 className="font-display text-5xl font-bold text-gold">Bingolazo</h1>
        <p className="text-lg text-mist">{clientName}</p>
      </div>
    </main>
  );
}
