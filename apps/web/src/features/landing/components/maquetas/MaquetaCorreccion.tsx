import { BotonFalso, EtiquetaEstado } from "./piezas";

const RESUMEN = [
  { concepto: "Neto corregido", monto: "$16.511" },
  { concepto: "IVA (19%)", monto: "$3.137" },
  { concepto: "IABA 10%", monto: "$1.084" },
] as const;

export function MaquetaCorreccion() {
  return (
    <div
      role="img"
      aria-label="Tarjeta de revisión: el neto leído no cuadra con las líneas y Facturín sugiere el monto correcto, con botones para aplicar o ignorar."
      className="box-border flex w-full max-w-[480px] flex-col gap-4 rounded-2xl border border-border-strong bg-canvas p-6 text-left shadow-elevado"
    >
      <div className="flex flex-col gap-3">
        <EtiquetaEstado tono="urgente">No cuadra</EtiquetaEstado>
        <div className="text-xl leading-[1.3] font-medium">Hay 3 montos por revisar</div>
        <div className="text-[15px] leading-normal text-ink2">
          Los ítems suman $16.511 y el neto dice $16.613. Corrige el monto o pide un análisis más preciso en la nube.
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-paper p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] text-ink2">Neto, como lo leyó</span>
          <span className="text-xl font-medium tabular-nums">$16.613</span>
        </div>
        <div className="text-sm leading-normal">
          El neto probablemente es <b className="font-medium">$16.511</b>: coincide con la suma de las líneas, con el IVA y con
          el total.
        </div>
        <div className="flex gap-2">
          <BotonFalso primario className="h-11 px-4 text-[15px]">
            Aplicar $16.511
          </BotonFalso>
          <BotonFalso className="h-11 px-4 text-[15px]">Ignorar</BotonFalso>
        </div>
      </div>
      <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm tabular-nums">
        {RESUMEN.map((fila) => (
          <div key={fila.concepto} className="contents">
            <dt className="text-ink2">{fila.concepto}</dt>
            <dd className="m-0 text-right">{fila.monto}</dd>
          </div>
        ))}
        <dt className="-mr-4 border-t border-border pt-2 pr-4 font-medium">Total</dt>
        <dd className="m-0 border-t border-border pt-2 text-right font-medium">$20.732</dd>
      </dl>
    </div>
  );
}
