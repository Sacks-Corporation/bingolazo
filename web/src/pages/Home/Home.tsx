interface HomeProps {
  clientName: string;
}

export function Home({ clientName }: HomeProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2 bg-stage p-6 text-center text-cream">
      <h1 className="font-display text-5xl font-bold text-gold">Bingolazo</h1>
      <p className="text-lg text-mist">{clientName}</p>
    </main>
  );
}
