import type { Categoria, MotivoEscalamiento, TipoDocumento } from "@facturin/core";
import type { EstadoIALocal } from "../../../lib/estadoIALocal";
import type { Textos } from "../idiomas";

export function opcionesTipo(t: Textos): Array<{ valor: TipoDocumento; texto: string }> {
  return [
    { valor: "factura", texto: t.tipos.factura },
    { valor: "boleta", texto: t.tipos.boleta },
    { valor: "otro", texto: t.tipos.otro },
  ];
}

export function opcionesCategoria(t: Textos): Array<{ valor: Categoria; texto: string }> {
  return [
    { valor: "alimentacion", texto: t.categorias.alimentacion },
    { valor: "transporte", texto: t.categorias.transporte },
    { valor: "oficina", texto: t.categorias.oficina },
    { valor: "servicios", texto: t.categorias.servicios },
    { valor: "otro", texto: t.categorias.otro },
  ];
}

export function textoTipo(tipo: TipoDocumento, t: Textos): string {
  return opcionesTipo(t).find((o) => o.valor === tipo)?.texto ?? t.tipos.documento;
}

export function textoCategoria(categoria: Categoria, t: Textos): string {
  return opcionesCategoria(t).find((o) => o.valor === categoria)?.texto ?? t.categorias.otro;
}

export const TIPOS_IMAGEN = ["image/jpeg", "image/png"];

export function textosConsentimiento(
  motivo: MotivoEscalamiento,
  t: Textos,
  estadoLocal: EstadoIALocal | null = null,
): { titulo: string; cuerpo: string; pie: string } {
  switch (motivo.tipo) {
    case "lectura-no-cuadra":
      return t.consentimiento.noCuadra;
    case "lectura-fallida":
      return t.consentimiento.fallida;
    case "sin-ia-local":
      if (estadoLocal === "falta-activar") return t.consentimiento.sinActivar;
      if (estadoLocal === "descargando") return t.consentimiento.descargando;
      return t.consentimiento.sinIa;
  }
}
