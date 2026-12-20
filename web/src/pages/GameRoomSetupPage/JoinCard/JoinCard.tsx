import { QRCodeSVG } from 'qrcode.react';

interface JoinCardProps {
  code: string;
  codeClassName: string;
  /** Lo que codifica el QR; `null` si falta configurar `VITE_APP_URL`. */
  qrValue: string | null;
  /** Dirección de `app/` para escribir a mano; `null` si falta configurarla. */
  address: string | null;
}

export function JoinCard({
  code,
  codeClassName,
  qrValue,
  address,
}: JoinCardProps) {
  return (
    <aside className="flex min-w-0 flex-none flex-col items-center gap-5 self-center rounded-[28px] bg-cream px-10 py-9 text-ink w-full max-w-[520px] lg:w-[520px] lg:self-stretch lg:short:gap-3 lg:short:px-8 lg:short:py-5">
      <h2 className="text-center font-display text-4xl font-extrabold text-danger lg:short:text-[28px]">
        Escaneá para jugar
      </h2>

      {/* En `lg` el recuadro es el cuadrado más grande que entra en el lugar
          libre de la tarjeta, sin importar el alto de la ventana. */}
      <div className="flex w-full items-center justify-center lg:min-h-0 lg:flex-1 lg:[container-type:size]">
        <div className="flex aspect-square w-full items-center justify-center rounded-2xl border-[1.5px] border-line bg-white p-4 lg:w-[min(100cqw,100cqh)] lg:short:p-3">
          {qrValue ? (
            // Sin margen propio: lo dan el recuadro blanco y la tarjeta clara.
            <QRCodeSVG
              value={qrValue}
              size={256}
              level="M"
              marginSize={0}
              bgColor="#ffffff"
              fgColor="#14231a"
              title="Código QR de la sala"
              className="size-full"
            />
          ) : (
            <p role="alert" className="text-center text-base text-ink-muted">
              Falta configurar VITE_APP_URL: sin esa dirección no se puede armar
              el QR.
            </p>
          )}
        </div>
      </div>

      <div className="flex w-full min-w-0 flex-none flex-col items-center gap-1.5">
        {address && (
          <p className="max-w-full text-center text-base wrap-anywhere text-ink-muted">
            o entrá a {address} e ingresá el código
          </p>
        )}
        <p
          className={`max-w-full text-center font-display leading-none font-extrabold break-all text-felt ${codeClassName}`}
        >
          {code}
        </p>
      </div>
    </aside>
  );
}
