"use client";

import { useTextosPortada } from "../../hooks/useTextosPortada";
import { BotonFalso, EtiquetaEstado } from "./piezas";

export function MaquetaCorreccion() {
  const { t } = useTextosPortada();
  const m = t.maquetas.correccion;
  const resumen = [
    { concepto: m.netoCorregido, monto: "$16.511" },
    { concepto: m.iva, monto: "$3.137" },
    { concepto: m.iaba, monto: "$1.084" },
  ];
  return (
    <div
      role="img"
      aria-label={m.etiqueta}
      className="box-border flex w-full max-w-[480px] flex-col gap-4 rounded-2xl border border-border-strong bg-canvas p-6 text-left shadow-elevado"
    >
      <div className="flex flex-col gap-3">
        <EtiquetaEstado tono="urgente">{m.noCuadra}</EtiquetaEstado>
        <div className="text-xl leading-[1.3] font-medium">{m.titulo}</div>
        <div className="text-[15px] leading-normal text-ink2">
          {m.texto}
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-paper p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] text-ink2">{m.netoLeido}</span>
          <span className="text-xl font-medium tabular-nums">$16.613</span>
        </div>
        <div className="text-sm leading-normal">
          {m.probable}<b className="font-medium">$16.511</b>
          {m.coincide}
        </div>
        <div className="flex gap-2">
          <BotonFalso primario className="h-11 px-4 text-[15px]">
            {m.aplicar}
          </BotonFalso>
          <BotonFalso className="h-11 px-4 text-[15px]">{m.ignorar}</BotonFalso>
        </div>
      </div>
      <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm tabular-nums">
        {resumen.map((fila) => (
          <div key={fila.concepto} className="contents">
            <dt className="text-ink2">{fila.concepto}</dt>
            <dd className="m-0 text-right">{fila.monto}</dd>
          </div>
        ))}
        <dt className="-mr-4 border-t border-border pt-2 pr-4 font-medium">{m.total}</dt>
        <dd className="m-0 border-t border-border pt-2 text-right font-medium">$20.732</dd>
      </dl>
    </div>
  );
}
