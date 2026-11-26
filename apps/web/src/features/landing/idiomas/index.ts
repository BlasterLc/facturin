import type { Idioma } from "@facturin/core";
import { en } from "./en";
import { es, type TextosPortada } from "./es";

export type { TextosPortada };

export function textosPortadaDe(idioma: Idioma): TextosPortada {
  return idioma === "es" ? es : en;
}
