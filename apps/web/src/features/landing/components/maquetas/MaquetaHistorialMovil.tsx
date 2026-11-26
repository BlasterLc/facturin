"use client";

import { useTextosPortada } from "../../hooks/useTextosPortada";
import { EtiquetaEstado, MarcoTelefono, PuntoEquipo, PuntoNube } from "./piezas";

type Documento = {
  emisor: string;
  tipo: "factura" | "boleta";
  folio: string;
  fecha: string;
  origen: "equipo" | "nube";
  total: string;
  estado: "ok" | "atencion" | "urgente";
};

const DOCUMENTOS: readonly Documento[] = [
  { emisor: "Distribuidora Ficticia del Sur", tipo: "factura", folio: "1001", fecha: "26-11-2026", origen: "equipo", total: "$236.640", estado: "ok" },
  { emisor: "Lácteos Ficticios", tipo: "factura", folio: "1002", fecha: "25-11-2026", origen: "nube", total: "$98.420", estado: "ok" },
  { emisor: "Almacén Ficticio", tipo: "boleta", folio: "900", fecha: "24-11-2026", origen: "equipo", total: "$30.000", estado: "ok" },
  { emisor: "Bodega Ficticia", tipo: "factura", folio: "1003", fecha: "23-11-2026", origen: "nube", total: "$412.980", estado: "atencion" },
  { emisor: "Abarrotes Ficticios", tipo: "factura", folio: "1004", fecha: "17-11-2026", origen: "equipo", total: "$187.560", estado: "urgente" },
];

function Origen({ origen }: { origen: Documento["origen"] }) {
  const { t } = useTextosPortada();
  return (
    <span className="flex items-center gap-2 text-[13px] text-ink2">
      {origen === "equipo" ? <PuntoEquipo /> : <PuntoNube />}
      {origen === "equipo" ? t.maquetas.historial.enEquipo : t.maquetas.historial.enNube}
    </span>
  );
}

export function MaquetaHistorialMovil() {
  const { t } = useTextosPortada();
  const m = t.maquetas.historial;
  const textoEstado = { ok: m.cuadra, atencion: m.revisar, urgente: m.noCuadra };
  return (
    <MarcoTelefono alto="largo" etiqueta={m.etiqueta}>
      <div className="flex flex-col gap-4 p-4">
        <div className="mt-2 font-display text-[34px] leading-[1.08] font-medium tracking-[-0.02em]">{m.titulo}</div>
        <div className="grid grid-cols-3 gap-3 rounded-xl border border-border p-4">
          <div className="flex flex-col gap-1">
            <span className="text-3xl leading-[1.05] font-medium tracking-[-0.02em]">4</span>
            <span className="flex items-center gap-1.5 text-[13px] text-ink2">
              <PuntoEquipo />
              {m.enEquipo}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-3xl leading-[1.05] font-medium tracking-[-0.02em]">2</span>
            <span className="flex items-center gap-1.5 text-[13px] text-ink2">
              <PuntoNube />
              {m.enNube}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-3xl leading-[1.05] font-medium tracking-[-0.02em]">1</span>
            <span className="text-[13px] text-ink2">{m.aMano}</span>
          </div>
        </div>
        <div className="flex gap-2 text-sm font-medium">
          <span className="flex h-9 items-center rounded-full border border-accent bg-accent-soft px-3.5 text-accent-strong">{m.todos}</span>
          <span className="flex h-9 items-center rounded-full border border-border-strong px-3.5">{m.enEquipo}</span>
          <span className="flex h-9 items-center rounded-full border border-border-strong px-3.5">{m.enNube}</span>
        </div>
        <div className="overflow-hidden rounded-xl border border-border">
          {DOCUMENTOS.map((doc, indice) => (
            <div key={doc.folio} className={`flex justify-between gap-3 px-4 py-3 ${indice > 0 ? "border-t border-border" : ""}`}>
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-[15px] leading-[1.35] font-medium">{doc.emisor}</span>
                <span className="text-[13px] text-ink2">
                  {doc.tipo === "factura" ? m.factura : m.boleta} <span className="font-mono text-xs">{m.numero} {doc.folio}</span> · {doc.fecha}
                </span>
                <Origen origen={doc.origen} />
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <span className="text-[15px] font-medium tabular-nums">{doc.total}</span>
                <EtiquetaEstado tono={doc.estado} className="h-6 px-2.5 text-xs">
                  {textoEstado[doc.estado]}
                </EtiquetaEstado>
              </div>
            </div>
          ))}
        </div>
      </div>
    </MarcoTelefono>
  );
}
