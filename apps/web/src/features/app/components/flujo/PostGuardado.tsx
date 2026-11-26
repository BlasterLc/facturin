"use client";

import type { RegistroDocumento } from "@facturin/core";
import { useState } from "react";
import { PantallaGuardado } from "../escanear/Cierres";
import { Marco } from "../Marco";
import { AntesDeFirmar } from "./AntesDeFirmar";
import { PagoYPrecios } from "./PagoYPrecios";
import { pasoInicial, pasoVigente, type PasoPostGuardado } from "../../logica/postGuardado";
import { ResultadoGuardado } from "./ResultadoGuardado";

/**
 * Recorrido tras guardar: las facturas pasan por resultado, antes de firmar y pago; boletas y "otro"
 * van directo al cierre. Sin `registro` se empieza por el resultado y cada pantalla maneja su `aplica`.
 */
export function PostGuardado({ id, registro, onOtro }: { id: string; registro: RegistroDocumento | null; onOtro: () => void }) {
  const [pasoElegido, setPaso] = useState<PasoPostGuardado>(pasoInicial(registro));
  // El registro puede llegar después de montar: si no es factura, se salta directo al cierre.
  const paso = pasoVigente(pasoElegido, registro);

  if (paso === "cierre") {
    return (
      <Marco seccion="escanear">
        <PantallaGuardado registro={registro} onOtro={onOtro} />
      </Marco>
    );
  }

  return (
    <Marco seccion="escanear" navegacion="marca">
      {paso === "resultado" && (
        <ResultadoGuardado id={id} paso={{ actual: 1, total: 3 }} onSeguir={() => setPaso("recepcion")} />
      )}
      {paso === "recepcion" && (
        <AntesDeFirmar id={id} paso={{ actual: 2, total: 3 }} onTerminar={() => setPaso("pago")} />
      )}
      {paso === "pago" && <PagoYPrecios id={id} paso={{ actual: 3, total: 3 }} onTerminar={() => setPaso("cierre")} />}
    </Marco>
  );
}
