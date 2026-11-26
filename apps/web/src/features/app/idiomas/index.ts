import type { Idioma } from "@facturin/core";
import { en } from "./en";
import { es, type Textos } from "./es";

export type { Textos };

export function textosDe(idioma: Idioma): Textos {
  return idioma === "es" ? es : en;
}
