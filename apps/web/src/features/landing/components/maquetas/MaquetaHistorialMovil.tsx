import { EtiquetaEstado, MarcoTelefono, PuntoEquipo, PuntoNube } from "./piezas";

type Documento = {
  emisor: string;
  tipo: "Factura" | "Boleta";
  folio: string;
  fecha: string;
  origen: "equipo" | "nube";
  total: string;
  estado: "ok" | "atencion" | "urgente";
};

const DOCUMENTOS: readonly Documento[] = [
  { emisor: "Bebidas del Sur Ltda.", tipo: "Factura", folio: "48213", fecha: "21-11-2026", origen: "equipo", total: "$236.640", estado: "ok" },
  { emisor: "Lácteos Maule SpA", tipo: "Factura", folio: "90417", fecha: "20-11-2026", origen: "nube", total: "$98.420", estado: "ok" },
  { emisor: "Comercio Ejemplo", tipo: "Boleta", folio: "123456", fecha: "19-11-2026", origen: "equipo", total: "$30.000", estado: "ok" },
  { emisor: "Abarrotes Central S.A.", tipo: "Factura", folio: "77102", fecha: "18-11-2026", origen: "nube", total: "$412.980", estado: "atencion" },
  { emisor: "Distribuidora Ejemplo S.A.", tipo: "Factura", folio: "123455", fecha: "12-11-2026", origen: "equipo", total: "$187.560", estado: "urgente" },
];

const TEXTO_ESTADO: Record<Documento["estado"], string> = {
  ok: "Cuadra",
  atencion: "Revisar",
  urgente: "No cuadra",
};

function Origen({ origen }: { origen: Documento["origen"] }) {
  return (
    <span className="flex items-center gap-2 text-[13px] text-ink2">
      {origen === "equipo" ? <PuntoEquipo /> : <PuntoNube />}
      {origen === "equipo" ? "En tu equipo" : "En la nube"}
    </span>
  );
}

export function MaquetaHistorialMovil() {
  return (
    <MarcoTelefono alto="largo" etiqueta="Vista del celular: historial de documentos con cuántos se leyeron en el equipo, en la nube o a mano, y si cada uno cuadra.">
      <div className="flex flex-col gap-4 p-4">
        <div className="mt-2 font-display text-[34px] leading-[1.08] font-medium tracking-[-0.02em]">Historial</div>
        <div className="grid grid-cols-3 gap-3 rounded-xl border border-border p-4">
          <div className="flex flex-col gap-1">
            <span className="text-3xl leading-[1.05] font-medium tracking-[-0.02em]">4</span>
            <span className="flex items-center gap-1.5 text-[13px] text-ink2">
              <PuntoEquipo />
              En tu equipo
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-3xl leading-[1.05] font-medium tracking-[-0.02em]">2</span>
            <span className="flex items-center gap-1.5 text-[13px] text-ink2">
              <PuntoNube />
              En la nube
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-3xl leading-[1.05] font-medium tracking-[-0.02em]">1</span>
            <span className="text-[13px] text-ink2">A mano</span>
          </div>
        </div>
        <div className="flex gap-2 text-sm font-medium">
          <span className="flex h-9 items-center rounded-full border border-accent bg-accent-soft px-3.5 text-accent-strong">Todos</span>
          <span className="flex h-9 items-center rounded-full border border-border-strong px-3.5">En tu equipo</span>
          <span className="flex h-9 items-center rounded-full border border-border-strong px-3.5">En la nube</span>
        </div>
        <div className="overflow-hidden rounded-xl border border-border">
          {DOCUMENTOS.map((doc, indice) => (
            <div key={doc.folio} className={`flex justify-between gap-3 px-4 py-3 ${indice > 0 ? "border-t border-border" : ""}`}>
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-[15px] leading-[1.35] font-medium">{doc.emisor}</span>
                <span className="text-[13px] text-ink2">
                  {doc.tipo} <span className="font-mono text-xs">N° {doc.folio}</span> · {doc.fecha}
                </span>
                <Origen origen={doc.origen} />
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <span className="text-[15px] font-medium tabular-nums">{doc.total}</span>
                <EtiquetaEstado tono={doc.estado} className="h-6 px-2.5 text-xs">
                  {TEXTO_ESTADO[doc.estado]}
                </EtiquetaEstado>
              </div>
            </div>
          ))}
        </div>
      </div>
    </MarcoTelefono>
  );
}
