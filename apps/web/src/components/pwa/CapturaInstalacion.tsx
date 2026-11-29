"use client";

import { instalacionDelNavegador } from "../../lib/instalacion";

// Al cargar el módulo y no en un efecto: Chrome avisa una sola vez, a veces antes de que la
// persona llegue a Escanear (desde la portada, por ejemplo).
instalacionDelNavegador();

export function CapturaInstalacion() {
  return null;
}
