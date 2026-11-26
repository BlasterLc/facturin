import type { Hallazgo, Validacion } from "@facturin/core";
import type { Textos } from "../idiomas";

export type EstadoLectura = "cuadra" | "revisar" | "no-cuadra";

function miles(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function numero(v: number | null | undefined): string {
  if (v === null || v === undefined) return "";
  if (!Number.isInteger(v)) return String(v).replace(".", ",");
  return v < 0 ? `-${miles(-v)}` : miles(v);
}

export function pesos(v: number | null | undefined): string {
  if (v === null || v === undefined) return "—";
  if (!Number.isInteger(v)) return `$${numero(v)}`;
  return v < 0 ? `-$${miles(-v)}` : `$${miles(v)}`;
}

export function fecha(iso: string | null | undefined, sinFecha = "Sin fecha"): string {
  if (!iso) return sinFecha;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : iso;
}

export function rut(valor: string | null | undefined): string {
  if (!valor) return "—";
  const m = /^(\d+)-([\dkK])$/.exec(valor);
  return m ? `${miles(Number(m[1]))}-${m[2].toUpperCase()}` : valor;
}

export function estadoValidacion(v: Validacion): EstadoLectura {
  if (v.errores.length > 0) return "no-cuadra";
  if (v.advertencias.length > 0) return "revisar";
  return "cuadra";
}

function numeroDeLinea(campo: string | undefined): number | null {
  const m = /^items\[(\d+)\]/.exec(campo ?? "");
  return m ? Number(m[1]) + 1 : null;
}

export function hallazgosDelCampo(v: Validacion, campo: string): { errores: Hallazgo[]; advertencias: Hallazgo[] } {
  return {
    errores: v.errores.filter((h) => h.campo === campo),
    advertencias: v.advertencias.filter((h) => h.campo === campo),
  };
}

const CAMPOS_MONTO = new Set(["neto", "iva", "total", "exento", "depositoEnvases", "impuestosAdicionales"]);

function esMonto(campo: string | undefined): boolean {
  return !!campo && (CAMPOS_MONTO.has(campo) || campo.startsWith("impuestosAdicionales["));
}

export function resumenRevision(v: Validacion, t: Textos): string {
  const partes: string[] = [];
  if (v.errores.length > 0) {
    const montos = v.errores.every((h) => esMonto(h.campo));
    partes.push(montos ? t.revision.montosPorRevisar(v.errores.length) : t.revision.datosPorRevisar(v.errores.length));
  }
  if (v.advertencias.length > 0) {
    const lineas = v.advertencias.every((h) => numeroDeLinea(h.campo) !== null);
    partes.push(lineas ? t.revision.lineasParaMirar(v.advertencias.length) : t.revision.datosParaMirar(v.advertencias.length));
  }
  const total = v.errores.length + v.advertencias.length;
  return partes.length === 0 ? t.revision.cuadra : t.revision.hay(total, partes.length === 2 ? t.revision.y(partes[0], partes[1]) : partes[0]);
}
