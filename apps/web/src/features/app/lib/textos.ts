import type { Categoria, MotivoEscalamiento, TipoDocumento } from "@facturin/core";

export const TIPOS: Array<{ valor: TipoDocumento; texto: string }> = [
  { valor: "factura", texto: "Factura" },
  { valor: "boleta", texto: "Boleta" },
  { valor: "otro", texto: "Otro" },
];

export const CATEGORIAS: Array<{ valor: Categoria; texto: string }> = [
  { valor: "alimentacion", texto: "Alimentación" },
  { valor: "transporte", texto: "Transporte" },
  { valor: "oficina", texto: "Oficina" },
  { valor: "servicios", texto: "Servicios" },
  { valor: "otro", texto: "Otro" },
];

export function textoTipo(tipo: TipoDocumento): string {
  return TIPOS.find((t) => t.valor === tipo)?.texto ?? "Documento";
}

export function textoCategoria(categoria: Categoria): string {
  return CATEGORIAS.find((c) => c.valor === categoria)?.texto ?? "Otro";
}

export const TIPOS_IMAGEN = ["image/jpeg", "image/png"];

export const TEXTO_SOLO_IMAGENES = "Solo se aceptan fotos JPG o PNG. Si tu foto es HEIC o WEBP, guárdala como JPG y vuelve a subirla.";

export function textosConsentimiento(motivo: MotivoEscalamiento): { titulo: string; cuerpo: string; pie: string } {
  switch (motivo.tipo) {
    case "lectura-no-cuadra":
      return {
        titulo: "La lectura en tu equipo no cuadra",
        cuerpo: "Para un análisis más preciso, la foto saldrá de tu equipo y se leerá en la nube. Esto es lo que no cuadra:",
        pie: "Si lo dejas en tu equipo, verás los datos con lo que no cuadra para corregirlo a mano.",
      };
    case "lectura-fallida":
      return {
        titulo: "No se pudo leer en tu equipo",
        cuerpo: "Para intentarlo de nuevo en la nube, la foto saldrá de tu equipo y se leerá allá.",
        pie: "Si no la envías, podrás escribir los datos a mano.",
      };
    case "sin-ia-local":
      return {
        titulo: "¿Analizar este documento en la nube?",
        cuerpo: "Este equipo no puede leer facturas en local. Para analizar este documento, la foto saldrá de tu equipo y se leerá en la nube.",
        pie: "Si no la envías, podrás escribir los datos a mano.",
      };
  }
}
